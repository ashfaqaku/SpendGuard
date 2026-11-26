"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";

const MAX_FILE_SIZE = 9 * 1024 * 1024; // 9 MB (leaves headroom for Server Action multipart overhead)

const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
];

const ALLOWED_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg"];

// File magic bytes (signatures) for content validation
const FILE_SIGNATURES: Record<string, Uint8Array> = {
  ".pdf": new Uint8Array([0x25, 0x50, 0x44, 0x46]), // %PDF
  ".png": new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), // PNG
  ".jpg": new Uint8Array([0xff, 0xd8, 0xff]), // JPEG
  ".jpeg": new Uint8Array([0xff, 0xd8, 0xff]), // JPEG
};

interface UploadResult {
  success: boolean;
  error?: string;
  uploadId?: string;
  filePath?: string;
}

/**
 * Reads the first N bytes of a file as a Uint8Array for signature checking.
 */
async function readFileSignature(file: File, bytes: number): Promise<Uint8Array> {
  const slice = file.slice(0, Math.min(bytes, file.size));
  const arrayBuffer = await slice.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}

/**
 * Validates that the file's actual content signature matches the expected type.
 * Rejects files whose magic bytes do not match the allowed file format.
 */
function validateFileSignature(
  signature: Uint8Array,
  extension: string
): boolean {
  const expected = FILE_SIGNATURES[extension];
  if (!expected) {
    return false;
  }
  if (signature.length < expected.length) {
    return false;
  }
  for (let i = 0; i < expected.length; i++) {
    if (signature[i] !== expected[i]) {
      return false;
    }
  }
  return true;
}

export async function uploadInvoice(
  formData: FormData
): Promise<UploadResult> {
  const supabase = createServerSupabaseClient();

  console.error("[INVOICE_DIAG] server_action_entered");

  // Extract file from FormData (Next.js Server Actions pass File via FormData)
  const file = formData.get("file") as File;

  // 1. Require authenticated user
  console.error("[INVOICE_DIAG] stage_auth_check");
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      success: false,
      error: "Authentication required. Please sign in again.",
    };
  }

  // 2. Obtain company ID via trusted RPC (never trust client-supplied value)
  console.error("[INVOICE_DIAG] stage_rpc_call");
  const { data: companyId, error: rpcError } = await supabase.rpc(
    "get_my_company_id"
  );

  if (rpcError || !companyId) {
    return {
      success: false,
      error: "Unable to determine your company. Please complete onboarding.",
    };
  }

  // 3. Validate file presence
  console.error("[INVOICE_DIAG] stage_file_validation");
  if (!file || file.size === 0) {
    return {
      success: false,
      error: "No file provided or file is empty.",
    };
  }

  // 4. Validate file size on server (9 MB leaves room for multipart request overhead)
  if (file.size > MAX_FILE_SIZE) {
    return {
      success: false,
      error: "File size must be less than 9 MB.",
    };
  }

  // 5. Validate MIME type
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return {
      success: false,
      error: "Only PDF, PNG, and JPG files are allowed.",
    };
  }

  // 6. Validate file extension
  const fileNameLower = file.name.toLowerCase();
  const hasAllowedExtension = ALLOWED_EXTENSIONS.some((ext) =>
    fileNameLower.endsWith(ext)
  );

  if (!hasAllowedExtension) {
    return {
      success: false,
      error: "Unsupported file type. Only PDF, PNG, and JPG files are allowed.",
    };
  }

  // 7. Validate MIME type matches extension (basic consistency check)
  const ext = fileNameLower.substring(fileNameLower.lastIndexOf("."));
  const mimeForExt: Record<string, string> = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
  };

  const expectedMime = mimeForExt[ext];
  if (expectedMime && file.type !== expectedMime) {
    return {
      success: false,
      error: "File type does not match the file extension.",
    };
  }

  // 8. Validate file content signature (magic bytes)
  //    Rejects files whose actual content does not match the allowed type,
  //    even if MIME type and extension were spoofed by the client.
  const maxSignatureBytes = 8;
  const signature = await readFileSignature(file, maxSignatureBytes);
  if (!validateFileSignature(signature, ext)) {
    return {
      success: false,
      error: "File content does not match the declared file type.",
    };
  }

  // 9. Generate random, safe storage filename
  const randomSuffix = crypto.randomUUID();
  const safeFileName = `${randomSuffix}${ext}`;
  const filePath = `${companyId}/${safeFileName}`;

  // 9. Upload to Supabase Storage (private bucket, company-scoped path)
  console.error("[INVOICE_DIAG] stage_storage_upload");
  const { error: uploadError } = await supabase.storage
    .from("invoices")
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    return {
      success: false,
      error: "Failed to upload file to storage. Please try again.",
    };
  }

  console.error("[INVOICE_DIAG] stage_storage_upload_success");

  // 10. Create invoice upload record in database
  console.error("[INVOICE_DIAG] stage_db_insert");
  const { data: uploadRecord, error: recordError } = await supabase
    .from("invoice_uploads")
    .insert({
      company_id: companyId,
      uploaded_by: user.id,
      file_name: file.name,
      file_url: filePath, // Store storage path, not public URL
      file_type: file.type,
      file_size: file.size,
      extraction_status: "pending",
    })
    .select()
    .single();

  if (recordError) {
    console.error("[INVOICE_DIAG] recordError:", recordError);

    // Attempt to clean up the orphaned storage file
    await supabase.storage.from("invoices").remove([filePath]);

    return {
      success: false,
      error: "Failed to save upload record. Please try again.",
    };
  }

  console.error("[INVOICE_DIAG] stage_db_insert_success");

  return {
    success: true,
    uploadId: uploadRecord.id,
    filePath,
  };
}
