"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Invoice Extraction Server Action
 *
 * Flow:
 *   1. Load the invoice_uploads record (auth is scoped by RLS to the user's company)
 *   2. Fetch the file from Supabase Storage (private `invoices` bucket)
 *   3. Extract structured data:
 *        - If INVOICE_SERVICE_URL is set -> call the FastAPI invoice-service
 *          (NVIDIA NIM backend). API key stays server-side only.
 *        - Otherwise fall back to the built-in Google Gemini extraction.
 *   4. Save extracted data back to invoice_uploads (extracted_data + status)
 *
 * File types supported: PDF (text via service), PNG, JPG.
 * Never exposes API keys to the client.
 */

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

const INVOICE_SERVICE_URL = process.env.INVOICE_SERVICE_URL;
const INVOICE_SERVICE_API_KEY = process.env.INVOICE_SERVICE_API_KEY;

interface ExtractedInvoice {
  tool_name?: string;
  amount?: number;
  currency?: string;
  billing_cycle?: string;
  renewal_date?: string;
  category?: string;
}

interface ExtractResult {
  success: boolean;
  error?: string;
  extractedData?: ExtractedInvoice;
}

/* ------------------------------------------------------------------ */
/* Storage helper                                                     */
/* ------------------------------------------------------------------ */

async function fetchFileFromStorage(filePath: string): Promise<Buffer> {
  const supabase = createServerSupabaseClient();

  const { data, error } = await supabase.storage
    .from("invoices")
    .download(filePath);

  if (error || !data) {
    throw new Error(`Failed to download file from storage: ${error?.message}`);
  }

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/* ------------------------------------------------------------------ */
/* Python invoice-service (NVIDIA NIM) path                           */
/* ------------------------------------------------------------------ */

interface ServiceInvoice {
  vendor?: string;
  invoice_number?: string;
  invoice_date?: string;
  due_date?: string;
  currency?: string;
  subtotal?: number;
  tax?: number;
  total?: number;
  line_items?: Array<{
    description?: string;
    quantity?: number;
    unit_price?: number;
    amount?: number;
  }>;
  confidence_score?: number;
  needs_review?: boolean;
}

interface ServiceResponse {
  success: boolean;
  invoice?: ServiceInvoice;
  confidence_score?: number;
  needs_review?: boolean;
  method?: string;
  error?: string;
}

/**
 * Map the service's invoice schema into the app's extracted-data shape.
 * The service does not extract billing_cycle or category, so those stay null.
 */
function mapServiceInvoice(inv: ServiceInvoice): ExtractedInvoice {
  return {
    tool_name: inv.vendor ?? undefined,
    amount: inv.total ?? undefined,
    currency: inv.currency ?? undefined,
    billing_cycle: undefined,
    renewal_date: inv.due_date ?? inv.invoice_date ?? undefined,
    category: undefined,
  };
}

async function callInvoiceService(
  fileBuffer: Buffer,
  mimeType: string,
): Promise<ServiceResponse> {
  if (!INVOICE_SERVICE_URL) {
    throw new Error("INVOICE_SERVICE_URL is not configured");
  }

  const formData = new FormData();
  // Copy into a plain Uint8Array backed by a real ArrayBuffer so it's
  // assignable to BlobPart (Buffer's ArrayBufferLike is not).
  const uint8 = new Uint8Array(fileBuffer.byteLength);
  uint8.set(new Uint8Array(fileBuffer.buffer, fileBuffer.byteOffset, fileBuffer.byteLength));
  const blob = new Blob([uint8], { type: mimeType });
  formData.append("file", blob, "invoice");

  const headers: HeadersInit = {};
  if (INVOICE_SERVICE_API_KEY) {
    headers["X-API-Key"] = INVOICE_SERVICE_API_KEY;
  }

  const response = await fetch(`${INVOICE_SERVICE_URL.replace(/\/$/, "")}/extract`, {
    method: "POST",
    headers,
    body: formData,
  });

  const body = (await response.json()) as ServiceResponse;
  if (!response.ok) {
    throw new Error(
      `Invoice service error (${response.status}): ${body.error || "unknown error"}`,
    );
  }
  return body;
}

/* ------------------------------------------------------------------ */
/* Google Gemini fallback path                                        */
/* ------------------------------------------------------------------ */

async function callGemini(
  imageBuffer: Buffer,
  mimeType: string,
): Promise<ExtractedInvoice> {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY not configured");
  }

  const base64Image = Buffer.from(imageBuffer).toString("base64");

  const systemPrompt = `You are an invoice extraction assistant. Extract the following fields from the invoice image and return ONLY a valid JSON object with these exact keys:

- tool_name: string (name of the software/tool/service)
- amount: number (total invoice amount)
- currency: string (USD, EUR, INR, etc.)
- billing_cycle: string ("monthly", "yearly", "quarterly", etc.)
- renewal_date: string (YYYY-MM-DD format)
- category: string (e.g., "Design", "Development", "Marketing", etc.)

If a field is not found, use null. Return ONLY the JSON, no markdown, no explanation.`;

  const response = await fetch(`${GEMINI_ENDPOINT}?key=${GEMINI_API_KEY}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: systemPrompt,
            },
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Image,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 500,
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errorText}`);
  }

  const result = await response.json();
  const content = result.candidates?.[0]?.content?.parts?.[0]?.text || "";

  let jsonStr = content;
  const codeBlockMatch =
    content.match(/```json\n([\s\S]*?)\n```/) ||
    content.match(/```\n([\s\S]*?)\n```/);
  if (codeBlockMatch) {
    jsonStr = codeBlockMatch[1] || codeBlockMatch[0];
  } else {
    const braceMatch = content.match(/\{[\s\S]*\}/);
    if (braceMatch) {
      jsonStr = braceMatch[0];
    }
  }

  let repaired = false;
  let parsed: ExtractedInvoice | null = null;

  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    const openCount = (jsonStr.match(/\{/g) || []).length;
    const closeCount = (jsonStr.match(/\}/g) || []).length;
    if (openCount > closeCount) {
      const repairedStr = jsonStr + "}".repeat(openCount - closeCount);
      try {
        parsed = JSON.parse(repairedStr);
        repaired = true;
      } catch {
        // Repair failed, will throw below
      }
    }
  }

  if (parsed) {
    if (repaired) {
      console.error("[EXTRACT_DIAG] json_repaired", { originalLength: jsonStr.length });
    }
    return parsed;
  }

  throw new Error(`Failed to parse Gemini response as JSON: ${content.substring(0, 200)}`);
}

/* ------------------------------------------------------------------ */
/* Main extraction function                                           */
/* ------------------------------------------------------------------ */

export async function extractInvoice(
  uploadId: string
): Promise<ExtractResult> {
  const supabase = createServerSupabaseClient();

  console.error("[EXTRACT_DIAG] extract_invoice_entered", { uploadId });

  // 1. Fetch the upload record (RLS scopes to the user's company)
  const { data: uploadRecord, error: fetchError } = await supabase
    .from("invoice_uploads")
    .select("*")
    .eq("id", uploadId)
    .single();

  if (fetchError || !uploadRecord) {
    return {
      success: false,
      error: "Upload record not found",
    };
  }

  // 2. Check if already extracted
  if (uploadRecord.extraction_status === "completed") {
    return {
      success: true,
      extractedData: uploadRecord.extracted_data as ExtractedInvoice,
    };
  }

  // 3. Determine file type
  const fileName = uploadRecord.file_name;
  const fileExt = fileName.toLowerCase().substring(
    fileName.lastIndexOf(".")
  );

  const isPdf = fileExt === ".pdf";

  // PDFs: only the Python service can handle them (text extraction). Gemini
  // fallback does not support PDFs, so fall straight to service or fail.
  if (isPdf && !INVOICE_SERVICE_URL) {
    await supabase
      .from("invoice_uploads")
      .update({
        extraction_status: "failed",
        error_message:
          "PDF extraction requires the invoice microservice. Please upload PNG or JPG, or configure INVOICE_SERVICE_URL.",
      })
      .eq("id", uploadId);

    return {
      success: false,
      error: "PDF extraction not supported without the invoice microservice.",
    };
  }

  // 4. Update status to processing
  await supabase
    .from("invoice_uploads")
    .update({ extraction_status: "processing" })
    .eq("id", uploadId);

  try {
    // 5. Fetch file from storage
    console.error("[EXTRACT_DIAG] fetching_file_from_storage");
    const fileBuffer = await fetchFileFromStorage(uploadRecord.file_url);

    const mimeType =
      fileExt === ".png" ? "image/png" : fileExt === ".jpg" || fileExt === ".jpeg"
        ? "image/jpeg"
        : isPdf
          ? "application/pdf"
          : "";

    if (!mimeType) {
      throw new Error(`Unsupported file type: ${fileExt}`);
    }

    // 6. Extract: prefer the Python service, fall back to Gemini
    let extractedData: ExtractedInvoice;

    if (INVOICE_SERVICE_URL) {
      console.error("[EXTRACT_DIAG] calling_invoice_service");
      const serviceResponse = await callInvoiceService(fileBuffer, mimeType);
      if (!serviceResponse.success || !serviceResponse.invoice) {
        throw new Error(
          serviceResponse.error || "Invoice service returned no data",
        );
      }
      extractedData = mapServiceInvoice(serviceResponse.invoice);
      console.error("[EXTRACT_DIAG] invoice_service_response_received", {
        method: serviceResponse.method,
        confidence: serviceResponse.confidence_score,
        needsReview: serviceResponse.needs_review,
      });
    } else {
      console.error("[EXTRACT_DIAG] calling_gemini");
      extractedData = await callGemini(fileBuffer, mimeType);
      console.error("[EXTRACT_DIAG] gemini_response_received");
    }

    // 7. Save to database
    console.error("[EXTRACT_DIAG] saving_to_database");
    const { error: updateError } = await supabase
      .from("invoice_uploads")
      .update({
        extracted_data: extractedData,
        extraction_status: "completed",
      })
      .eq("id", uploadId);

    if (updateError) {
      throw new Error(`Failed to save extracted data: ${updateError.message}`);
    }

    console.error("[EXTRACT_DIAG] extraction_completed");

    return {
      success: true,
      extractedData,
    };
  } catch (error: unknown) {
    console.error("[EXTRACT_DIAG] extraction_failed", {
      errorType: typeof error,
      safeMessage: error instanceof Error ? error.message : String(error),
    });

    // Save failure status
    await supabase
      .from("invoice_uploads")
      .update({
        extraction_status: "failed",
        error_message:
          error instanceof Error ? error.message : "Extraction failed",
      })
      .eq("id", uploadId);

    return {
      success: false,
      error: error instanceof Error ? error.message : "Extraction failed",
    };
  }
}
