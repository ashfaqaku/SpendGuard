# SpendGuard Invoice Service

FastAPI microservice for structured invoice extraction. It sits behind the
Next.js SpendGuard app: the server action calls this service when
`INVOICE_SERVICE_URL` is set, falling back to the built-in Google Gemini
extraction otherwise.

All secrets (`NVIDIA_API_KEY`, `SERVICE_API_KEY`) are read **server-side only**.
The API key is never returned to the client.

## Features

- `POST /extract` — upload an invoice (PDF, PNG, JPG; max 10 MB) and get
  validated JSON back (vendor, invoice number, dates, currency, subtotal,
  tax, total, line items, confidence score, needs_review flag).
- `GET /health` — service health + configuration status.
- Simple API-key auth via `X-API-Key` header (`SERVICE_API_KEY`).
- Configurable CORS origins (`CORS_ORIGINS`).
- Request size limits, structured logging, clear error responses.
- Retries with exponential backoff for NVIDIA rate limits (~40 req/min on the
  free tier — see "Free tier note" below).
- Dockerfile included for one-command deployment.

## Quick start

```bash
cd invoice-service

# 1. Copy the example env and fill in real values
cp .env.example .env
# edit .env -> set NVIDIA_API_KEY, SERVICE_API_KEY, CORS_ORIGINS

# 2. Install dependencies
pip install -r requirements.txt

# 3. Run
uvicorn main:app --reload
```

The service will be available at `http://localhost:8000`.

## Environment variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NVIDIA_API_KEY` | Yes | — | NVIDIA NIM API key from https://build.nvidia.com |
| `NVIDIA_MODEL` | No | `nvidia/nemotron-3.5-super-vl-120b-a12b` | Vision-capable model for extraction |
| `NVIDIA_BASE_URL` | No | `https://integrate.api.nvidia.com/v1` | NVIDIA NIM base URL (OpenAI-compatible) |
| `SERVICE_API_KEY` | No | — | Protects `/extract` (send as `X-API-Key` header) |
| `CORS_ORIGINS` | No | `*` | Comma-separated allowed origins |
| `MAX_FILE_SIZE_MB` | No | `10` | Max upload size |
| `LOG_LEVEL` | No | `INFO` | Logging level |

`.env.example` contains placeholders only — never commit real values.

## API

### `POST /extract`

**Headers:** `X-API-Key: <SERVICE_API_KEY>` (if configured)

**Body:** `multipart/form-data` with a `file` field (PDF/PNG/JPG).

**Response (success):**

```json
{
  "success": true,
  "invoice": {
    "vendor": "Acme Corp",
    "invoice_number": "INV-100",
    "invoice_date": "2024-01-15",
    "due_date": "2024-02-15",
    "currency": "USD",
    "subtotal": 90.0,
    "tax": 10.0,
    "total": 100.0,
    "line_items": [
      {"description": "Seats", "quantity": 10, "unit_price": 9.0, "amount": 90.0}
    ],
    "confidence_score": 0.95,
    "needs_review": false
  },
  "method": "vision"
}
```

**Response (failure):**

```json
{
  "success": false,
  "error": "Failed to parse extraction result: ...",
  "method": "vision"
}
```

### `GET /health`

```json
{
  "status": "ok",
  "service": "invoice-service",
  "nvidia_configured": true,
  "auth_configured": true
}
```

## cURL examples

Health check:

```bash
curl http://localhost:8000/health
```

Extract an image (with API key):

```bash
curl -X POST http://localhost:8000/extract \
  -H "X-API-Key: your-service-api-key" \
  -F "file=@invoice.png"
```

Extract a PDF (text-first via pdfplumber):

```bash
curl -X POST http://localhost:8000/extract \
  -H "X-API-Key: your-service-api-key" \
  -F "file=@invoice.pdf"
```

Without auth (when `SERVICE_API_KEY` is not set):

```bash
curl -X POST http://localhost:8000/extract \
  -F "file=@invoice.png"
```

## Testing

```bash
pip install pytest
pytest -q
```

Tests mock the NVIDIA LLM call, so no network or API key is required.

## Docker

```bash
docker build -t spendguard-invoice-service .
docker run -p 8000:8000 --env-file .env spendguard-invoice-service
```

## Free tier note

NVIDIA free NIM endpoints are rate limited (about 40 requests/minute) and are
meant for prototyping, not production volume. The service handles `429`
responses and connection errors with exponential backoff
(`backoff_factor ** attempt`, up to 3 retries). If you exceed the free tier,
you'll see extraction failures until the rate limit resets — plan to upgrade
to a paid NVIDIA NIM endpoint for higher throughput.

## Wire into SpendGuard

Set `INVOICE_SERVICE_URL` (e.g. `https://invoice-service.onrender.com`) and
`INVOICE_SERVICE_API_KEY` in your Next.js app's Vercel environment variables,
then redeploy. The `extract-invoice` server action will call this service for
both PDFs and images, falling back to Gemini when the URL is not set.
