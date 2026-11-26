"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Invoice Extraction Server Action
 * Flow:
 * 1. Fetch file from Supabase Storage
 * 2. Call Google Gemini for OCR + structured JSON extraction (image files: PNG/JPG)
 * 3. Save extracted data to invoice_uploads table
 *
 * Note: PDF files are not supported for extraction yet.
 * Users should upload PNG/JPG images for AI extraction.
 */

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

interface ExtractResult {
  success: boolean;
  error?: string;
  extractedData?: {
    tool_name?: string;
    amount?: number;
    currency?: string;
    billing_cycle?: string;
    renewal_date?: string;
    category?: string;
  };
}

/**
 * Fetch file buffer from Supabase Storage
 */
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

/**
 * Send image to Google Gemini for OCR + structured JSON extraction.
 * Gemini can parse the invoice image directly and return structured JSON.
 */
async function callGemini(imageBuffer: Buffer, mimeType: string): Promise<ExtractResult["extractedData"]> {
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

  // Parse JSON from response (handle markdown code blocks and truncated responses)
  let jsonStr = content;

  // Try to extract from markdown code blocks
  const codeBlockMatch =
    content.match(/```json\n([\s\S]*?)\n```/) ||
    content.match(/```\n([\s\S]*?)\n```/);
  if (codeBlockMatch) {
    jsonStr = codeBlockMatch[1] || codeBlockMatch[0];
  } else {
    // Fallback: extract from first { to last }
    const braceMatch = content.match(/\{[\s\S]*\}/);
    if (braceMatch) {
      jsonStr = braceMatch[0];
    }
  }

  // Try to repair truncated JSON (missing closing brace)
  let repaired = false;
  let parsed: ExtractResult["extractedData"] | null = null;

  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    // Attempt repair: count open/close braces and add missing closing braces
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

/**
 * Main extraction function
 * Called after invoice upload completes
 */
export async function extractInvoice(
  uploadId: string
): Promise<ExtractResult> {
  const supabase = createServerSupabaseClient();

  console.error("[EXTRACT_DIAG] extract_invoice_entered", { uploadId });

  // 1. Fetch the upload record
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
      extractedData: uploadRecord.extracted_data as ExtractResult["extractedData"],
    };
  }

  // 3. Check file type - PDF not supported yet
  const fileExt = uploadRecord.file_name.toLowerCase().substring(
    uploadRecord.file_name.lastIndexOf(".")
  );

  if (fileExt === ".pdf") {
    await supabase
      .from("invoice_uploads")
      .update({
        extraction_status: "failed",
        error_message:
          "PDF extraction not supported yet. Please upload PNG or JPG image for AI extraction.",
      })
      .eq("id", uploadId);

    return {
      success: false,
      error: "PDF extraction not supported yet. Please upload PNG or JPG image.",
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
        : "";

    if (!mimeType) {
      throw new Error(`Unsupported file type: ${fileExt}`);
    }

    // 6. Call Gemini for OCR + structured JSON
    console.error("[EXTRACT_DIAG] calling_gemini");
    const extractedData = await callGemini(fileBuffer, mimeType);

    console.error("[EXTRACT_DIAG] gemini_response_received");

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
