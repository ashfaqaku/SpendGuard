"""SpendGuard Invoice Extraction Microservice.

FastAPI service that extracts structured invoice data from PDF/PNG/JPG files
using the NVIDIA NIM API (OpenAI-compatible). Designed to sit behind the
Next.js SpendGuard app: the server action calls this service when
INVOICE_SERVICE_URL is set, falling back to the built-in Gemini extraction
otherwise.

Security notes:
- All secrets (NVIDIA_API_KEY, SERVICE_API_KEY) are read server-side only.
- The API key is never returned to the client.
- File type and size are validated on the server.
"""

import base64
import io
import json
import logging
import os
import time
from typing import List, Optional

import pdfplumber
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from openai import APIConnectionError, APIStatusError, OpenAI, RateLimitError
from pydantic import BaseModel, Field

load_dotenv()

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("invoice-service")

# ---------------------------------------------------------------------------
# Configuration (all from env — never hardcode secrets)
# ---------------------------------------------------------------------------
NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY")
NVIDIA_MODEL = os.getenv("NVIDIA_MODEL", "nvidia/nemotron-3.5-super-vl-120b-a12b")
NVIDIA_BASE_URL = os.getenv("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1")
SERVICE_API_KEY = os.getenv("SERVICE_API_KEY")
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "*")
MAX_FILE_SIZE = int(os.getenv("MAX_FILE_SIZE_MB", "10")) * 1024 * 1024

ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg"}
ALLOWED_MIME_TYPES = {
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/jpg",
}

# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------
app = FastAPI(title="SpendGuard Invoice Service", version="1.0.0")

# CORS (configurable via env)
cors_origin_list = [o.strip() for o in CORS_ORIGINS.split(",") if o.strip()] or ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Pydantic models (strict schema for LLM output validation)
# ---------------------------------------------------------------------------
class LineItem(BaseModel):
    description: str = Field(default="", description="Line item description")
    quantity: Optional[float] = Field(default=1.0, description="Quantity")
    unit_price: Optional[float] = Field(default=None, description="Unit price")
    amount: Optional[float] = Field(default=None, description="Line total")


class InvoiceExtraction(BaseModel):
    vendor: Optional[str] = Field(default=None, description="Vendor / company name")
    invoice_number: Optional[str] = Field(default=None, description="Invoice number")
    invoice_date: Optional[str] = Field(default=None, description="Invoice date (YYYY-MM-DD)")
    due_date: Optional[str] = Field(default=None, description="Due date (YYYY-MM-DD)")
    currency: Optional[str] = Field(default="USD", description="Currency code")
    subtotal: Optional[float] = Field(default=None, description="Subtotal")
    tax: Optional[float] = Field(default=None, description="Tax amount")
    total: Optional[float] = Field(default=None, description="Invoice total")
    line_items: List[LineItem] = Field(default_factory=list, description="Line items")
    confidence_score: float = Field(default=0.0, ge=0.0, le=1.0, description="Confidence 0-1")
    needs_review: bool = Field(default=False, description="Flag for manual review")


class ExtractResponse(BaseModel):
    success: bool
    invoice: Optional[InvoiceExtraction] = None
    confidence_score: float = Field(default=0.0, ge=0.0, le=1.0)
    needs_review: bool = False
    method: Optional[str] = Field(default=None, description="text | vision")
    error: Optional[str] = None


# ---------------------------------------------------------------------------
# Auth dependency (simple API key via header)
# ---------------------------------------------------------------------------
async def verify_api_key(x_api_key: Optional[str] = Header(None)) -> bool:
    """Require X-API-Key header when SERVICE_API_KEY is configured.

    Reads the env var at request time (not import time) so tests can toggle it
    with monkeypatch and deployments don't need a restart after changing it.
    """
    service_key = os.getenv("SERVICE_API_KEY")
    if service_key:
        if not x_api_key or x_api_key != service_key:
            raise HTTPException(status_code=401, detail="Invalid or missing API key")
    else:
        logger.warning("SERVICE_API_KEY not configured — auth is disabled (dev mode)")
    return True


# ---------------------------------------------------------------------------
# NVIDIA NIM client
# ---------------------------------------------------------------------------
def get_nvidia_client() -> OpenAI:
    if not NVIDIA_API_KEY:
        raise HTTPException(
            status_code=500, detail="NVIDIA_API_KEY is not configured on the service"
        )
    return OpenAI(api_key=NVIDIA_API_KEY, base_url=NVIDIA_BASE_URL)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _file_extension(filename: str) -> str:
    return os.path.splitext(filename)[1].lower()


def _validate_file(file: UploadFile) -> None:
    """Validate file type, extension, and size. Raises HTTPException on failure."""
    ext = _file_extension(file.filename or "")
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {sorted(ALLOWED_EXTENSIONS)}",
        )
    if file.content_type and file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported MIME type '{file.content_type}'.",
        )
    if ext == ".pdf" and file.content_type not in ("application/pdf",):
        # PDFs sometimes lack a content type; only reject if clearly wrong
        pass


async def _read_file_bounded(file: UploadFile) -> bytes:
    """Read the uploaded file into memory, enforcing the max size limit."""
    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail=f"File too large. Max size is {MAX_FILE_SIZE // (1024 * 1024)} MB.",
        )
    if len(contents) == 0:
        raise HTTPException(status_code=400, detail="Empty file.")
    return contents


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract text from a PDF using pdfplumber. Returns empty string if no text
    or if the PDF cannot be parsed (e.g. scanned/image-only PDF), so callers can
    fall back to the vision path."""
    try:
        with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
            parts: List[str] = []
            for page in pdf.pages:
                try:
                    text = page.extract_text() or ""
                except Exception:
                    text = ""
                if text.strip():
                    parts.append(text)
            return "\n".join(parts).strip()
    except Exception:
        return ""


# ---------------------------------------------------------------------------
# NVIDIA LLM calls with retry / backoff
# ---------------------------------------------------------------------------
def _call_nvidia(
    messages: list,
    max_retries: int = 3,
    backoff_factor: float = 2.0,
) -> str:
    """Call the NVIDIA NIM API with rate-limit handling and exponential backoff.

    NVIDIA free-tier endpoints are rate limited (~40 req/min). On 429 /
    connection errors we back off and retry.
    """
    client = get_nvidia_client()
    last_error: Optional[Exception] = None

    for attempt in range(max_retries):
        try:
            response = client.chat.completions.create(
                model=NVIDIA_MODEL,
                messages=messages,
                temperature=0.1,
                max_tokens=1200,
            )
            content = response.choices[0].message.content or ""
            return content
        except RateLimitError as exc:
            last_error = exc
            wait = backoff_factor ** attempt
            logger.warning(
                "NVIDIA rate limited (attempt %d/%d), retrying in %.1fs",
                attempt + 1,
                max_retries,
                wait,
            )
            time.sleep(wait)
        except APIConnectionError as exc:
            last_error = exc
            wait = backoff_factor ** attempt
            logger.warning(
                "NVIDIA connection error (attempt %d/%d), retrying in %.1fs",
                attempt + 1,
                max_retries,
                wait,
            )
            time.sleep(wait)
        except APIStatusError as exc:
            if exc.status_code == 429:
                last_error = exc
                wait = backoff_factor ** attempt
                logger.warning(
                    "NVIDIA HTTP 429 (attempt %d/%d), retrying in %.1fs",
                    attempt + 1,
                    max_retries,
                    wait,
                )
                time.sleep(wait)
            else:
                raise

    raise last_error or RuntimeError("NVIDIA API call failed after retries")


def _parse_invoice_json(raw: str) -> dict:
    """Parse a JSON object from LLM output, tolerating markdown fences."""
    text = raw.strip()
    # Strip markdown code fences if present
    if text.startswith("```"):
        text = text.split("```", 2)[-1] if "```" in text[3:] else text
        # remove leading language tag
        lines = text.split("\n", 1)
        if lines and lines[0].strip() in ("json", "JSON"):
            text = lines[1] if len(lines) > 1 else ""
    # Fallback: extract from first { to last }
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        text = text[start : end + 1]
    try:
        return json.loads(text)
    except json.JSONDecodeError as exc:
        raise ValueError(f"LLM returned invalid JSON: {exc}") from exc


def _compute_needs_review(inv: InvoiceExtraction) -> bool:
    """Heuristic: flag for review if critical fields are missing or confidence low."""
    critical_missing = not inv.vendor or not inv.total
    return critical_missing or inv.confidence_score < 0.7


# ---------------------------------------------------------------------------
# Extraction prompts
# ---------------------------------------------------------------------------
def _text_extraction_prompt(invoice_text: str) -> str:
    return (
        "You are an invoice extraction assistant. Extract the following fields "
        "from the invoice TEXT below and return ONLY a valid JSON object "
        "(no markdown, no explanation).\n\n"
        "Fields:\n"
        "- vendor: string (company issuing the invoice)\n"
        "- invoice_number: string\n"
        "- invoice_date: string (YYYY-MM-DD)\n"
        "- due_date: string (YYYY-MM-DD)\n"
        "- currency: string (USD, EUR, etc.)\n"
        "- subtotal: number\n"
        "- tax: number\n"
        "- total: number\n"
        "- line_items: array of {description, quantity, unit_price, amount}\n"
        "- confidence_score: number between 0 and 1\n"
        "- needs_review: boolean (true if any critical field is missing/unclear)\n\n"
        "If a field is not found, use null. Return ONLY the JSON.\n\n"
        f"INVOICE TEXT:\n{invoice_text[:12000]}\n"
    )


def _vision_extraction_prompt() -> str:
    return (
        "You are an invoice extraction assistant. Extract the following fields "
        "from the invoice IMAGE and return ONLY a valid JSON object "
        "(no markdown, no explanation).\n\n"
        "Fields:\n"
        "- vendor: string (company issuing the invoice)\n"
        "- invoice_number: string\n"
        "- invoice_date: string (YYYY-MM-DD)\n"
        "- due_date: string (YYYY-MM-DD)\n"
        "- currency: string (USD, EUR, etc.)\n"
        "- subtotal: number\n"
        "- tax: number\n"
        "- total: number\n"
        "- line_items: array of {description, quantity, unit_price, amount}\n"
        "- confidence_score: number between 0 and 1\n"
        "- needs_review: boolean (true if any critical field is missing/unclear)\n\n"
        "If a field is not found, use null. Return ONLY the JSON."
    )


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "invoice-service",
        "nvidia_configured": bool(NVIDIA_API_KEY),
        "auth_configured": bool(SERVICE_API_KEY),
    }


@app.post("/extract", response_model=ExtractResponse)
async def extract_invoice(
    file: UploadFile = File(...),
    _auth: bool = Depends(verify_api_key),
):
    """Extract structured invoice data from an uploaded invoice file.

    Accepts PDF, PNG, JPG (max 10 MB). For PDFs, text is extracted first
    (pdfplumber) and sent to the LLM as text. If no text is found (scanned
    PDF) or for image files, the image is sent to a vision-capable model.
    """
    _validate_file(file)
    file_bytes = await _read_file_bounded(file)
    ext = _file_extension(file.filename or "")

    method: Optional[str] = None
    invoice: Optional[InvoiceExtraction] = None
    error: Optional[str] = None

    try:
        if ext == ".pdf":
            text = extract_text_from_pdf(file_bytes)
            if text and len(text) > 20:
                method = "text"
                prompt = _text_extraction_prompt(text)
                messages = [{"role": "user", "content": prompt}]
                raw = _call_nvidia(messages)
                data = _parse_invoice_json(raw)
                invoice = InvoiceExtraction(**data)
            else:
                # Scanned PDF: fall back to vision on the first page rendered
                # as an image. For simplicity we send the raw PDF bytes as a
                # base64 image; the vision model may handle it, otherwise
                # clients should upload PNG/JPG for scanned invoices.
                method = "vision"
                b64 = base64.b64encode(file_bytes).decode("utf-8")
                messages = [
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": _vision_extraction_prompt()},
                            {
                                "type": "image_url",
                                "image_url": {
                                    "url": f"data:application/pdf;base64,{b64}"
                                },
                            },
                        ],
                    }
                ]
                raw = _call_nvidia(messages)
                data = _parse_invoice_json(raw)
                invoice = InvoiceExtraction(**data)
        else:
            # Image file: vision model
            method = "vision"
            mime = file.content_type or "image/jpeg"
            b64 = base64.b64encode(file_bytes).decode("utf-8")
            messages = [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": _vision_extraction_prompt()},
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:{mime};base64,{b64}"},
                        },
                    ],
                }
            ]
            raw = _call_nvidia(messages)
            data = _parse_invoice_json(raw)
            invoice = InvoiceExtraction(**data)

        # Post-process: confidence and needs_review
        if invoice is None:
            raise HTTPException(status_code=500, detail="Extraction produced no result")

        invoice.needs_review = _compute_needs_review(invoice)

        return ExtractResponse(
            success=True,
            invoice=invoice,
            confidence_score=invoice.confidence_score,
            needs_review=invoice.needs_review,
            method=method,
        )

    except HTTPException:
        raise
    except ValueError as exc:
        logger.error("Failed to parse LLM output: %s", exc)
        return ExtractResponse(
            success=False,
            error=f"Failed to parse extraction result: {exc}",
            method=method,
        )
    except Exception as exc:  # noqa: BLE001
        logger.exception("Extraction failed")
        return ExtractResponse(
            success=False,
            error=f"Extraction failed: {exc}",
            method=method,
        )


# Allow running directly: `python main.py`
if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")))
