"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Upload,
  FileText,
  Loader2,
  CheckCircle,
  AlertCircle,
  XCircle,
  Eye,
  Trash2,
  Download,
  Sparkles,
  CreditCard,
  Plus,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { formatCurrency, formatDate } from "@/lib/utils";
import { uploadInvoice } from "@/app/actions/invoice-upload";
import { extractInvoice } from "@/app/actions/extract-invoice";

interface InvoiceUpload {
  id: string;
  file_name: string;
  file_url: string;
  file_type: string;
  file_size: number;
  extracted_data: {
    tool_name?: string;
    amount?: number;
    currency?: string;
    billing_cycle?: "monthly" | "yearly";
    renewal_date?: string;
    category?: string;
  } | null;
  extraction_status: "pending" | "processing" | "completed" | "failed";
  error_message: string | null;
  created_subscription_id: string | null;
  created_at: string;
}

export default function InvoicesPage() {
  const supabase = createClient();
  const router = useRouter();
  const [uploads, setUploads] = useState<InvoiceUpload[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [activeTab, setActiveTab] = useState("upload");
  const [dragActive, setDragActive] = useState(false);
  const [extractedPreview, setExtractedPreview] = useState<InvoiceUpload["extracted_data"] | null>(null);
  const [previewUploadId, setPreviewUploadId] = useState<string | null>(null);

  const fetchUploads = async () => {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from("profiles")
        .select("company_id")
        .eq("id", user.id)
        .single();

      if (!userData?.company_id) return;

      const { data, error } = await supabase
        .from("invoice_uploads")
        .select("*")
        .eq("company_id", userData.company_id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setUploads(data || []);
    } catch (error) {
      console.error("Error fetching uploads:", error);
      toast({ title: "Error", description: "Failed to load uploads", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUploads();
  }, []);

  const handleFileUpload = async (files: FileList) => {
    console.error("[INVOICE_DIAG] handler_started");
    const file = files[0];
    if (!file) return;

    setIsUploading(true);

    try {
      // Build FormData for Server Action (File cannot be passed directly due to client-side serialization)
      const formData = new FormData();
      formData.append("file", file);

      // Server-side validation and upload via Server Action
      console.error("[INVOICE_DIAG] calling_server_action");
      const result = await uploadInvoice(formData);
      console.error("[INVOICE_DIAG] server_action_returned", { success: result.success });

      if (!result.success) {
        toast({ title: "Error", description: result.error, variant: "destructive" });
        return;
      }

      toast({ title: "Uploaded!", description: "Invoice uploaded successfully." });
      fetchUploads();
      setActiveTab("history");

      // Trigger AI extraction (non-blocking, don't await)
      extractInvoice(result.uploadId!).then((extractResult) => {
        if (!extractResult.success && extractResult.error) {
          toast({
            title: "Extraction skipped",
            description: extractResult.error,
            variant: "destructive",
          });
        }
      }).catch((err) => {
        toast({
          title: "Extraction failed",
          description: err instanceof Error ? err.message : "Unknown error",
          variant: "destructive",
        });
        console.error("[EXTRACT_DIAG] client_extract_error", {
          errorType: typeof err,
          safeMessage: err instanceof Error ? err.message : String(err),
        });
      });
    } catch (error: unknown) {
      console.error("[INVOICE_DIAG] client_catch", {
        isError: error instanceof Error,
        errorType: typeof error,
        safeMessage: error instanceof Error ? error.message : String(error),
      });
      const message = error instanceof Error ? error.message : "Failed to upload file";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      console.error("[INVOICE_DIAG] handler_finished");
      setIsUploading(false);
    }
  };

  // Demo/mock extraction — retained for backward compatibility.
  // This does NOT call any real AI or NVIDIA API. It simulates extraction
  // with hardcoded sample data so the existing UI flow continues to work.
  // Phase 2 will replace this with real NVIDIA API integration.
  const triggerExtraction = async (uploadId: string) => {
    try {
      await supabase.from("invoice_uploads").update({ extraction_status: "processing" }).eq("id", uploadId);

      // Simulate AI extraction delay (demo only)
      setTimeout(async () => {
        // Mock extracted data — NOT real AI extraction
        const mockExtracted = {
          tool_name: "Figma Professional",
          amount: 45,
          currency: "USD",
          billing_cycle: "monthly" as const,
          renewal_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
          category: "Design",
        };

        const { error } = await supabase
          .from("invoice_uploads")
          .update({
            extracted_data: mockExtracted,
            extraction_status: "completed",
          })
          .eq("id", uploadId);

        if (!error) {
          toast({ title: "Extraction Complete (Demo)", description: "This is simulated demo data, not real AI extraction." });
          fetchUploads();
        }
      }, 3000);
    } catch (error) {
      await supabase
        .from("invoice_uploads")
        .update({ extraction_status: "failed", error_message: "Extraction failed" })
        .eq("id", uploadId);
    }
  };

  const handleCreateSubscription = async (upload: InvoiceUpload) => {
    if (!upload.extracted_data) return;

    const data = upload.extracted_data;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from("profiles")
        .select("company_id")
        .eq("id", user.id)
        .single();

      if (!userData?.company_id) return;

      const { data: subscription, error } = await supabase
        .from("subscriptions")
        .insert({
          company_id: userData.company_id,
          name: data.tool_name || "Unknown Tool",
          amount: data.amount || 0,
          currency: data.currency || "USD",
          billing_cycle: data.billing_cycle || "monthly",
          renewal_date: data.renewal_date || new Date().toISOString().split("T")[0],
          category: data.category || null,
          created_by: user.id,
          waste_status: "active",
        })
        .select()
        .single();

      if (error) throw error;

      // Update upload record with created subscription
      await supabase
        .from("invoice_uploads")
        .update({ created_subscription_id: subscription.id })
        .eq("id", upload.id);

      toast({ title: "Success!", description: "Subscription created from invoice" });
      fetchUploads();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to create subscription";
      toast({ title: "Error", description: message, variant: "destructive" });
    }
  };

  const handleDeleteUpload = async (id: string) => {
    if (!confirm("Delete this upload?")) return;

    try {
      const { error } = await supabase.from("invoice_uploads").delete().eq("id", id);
      if (error) throw error;
      toast({ title: "Deleted", description: "Upload removed" });
      fetchUploads();
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete", variant: "destructive" });
    }
  };

  const getStatusConfig = (status: string) => {
    switch (status) {
      case "pending":
        return { label: "Pending", color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300", icon: Loader2 };
      case "processing":
        return { label: "Processing", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400", icon: Sparkles };
      case "completed":
        return { label: "Completed", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-blue-400", icon: CheckCircle };
      case "failed":
        return { label: "Failed", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400", icon: AlertCircle };
      default:
        return { label: status, color: "bg-gray-100 text-gray-700", icon: FileText };
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Invoice Upload</h1>
          <p className="text-muted-foreground mt-1">Upload invoices securely to your company workspace</p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="upload">
            <Upload className="h-4 w-4 mr-2" />
            Upload Invoice
          </TabsTrigger>
          <TabsTrigger value="history">
            <FileText className="h-4 w-4 mr-2" />
            History ({uploads.length})
          </TabsTrigger>
        </TabsList>

        {/* Upload Tab */}
        <TabsContent value="upload" className="mt-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Upload Area */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  Upload Invoice
                </CardTitle>
                <CardDescription>
                  Drag & drop or click to upload a PDF or image of your invoice.
                  Files are validated on the server and stored securely.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div
                  className={cn(
                    "border-2 border-dashed rounded-xl p-8 text-center transition-colors",
                    dragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50",
                    isUploading && "opacity-50 pointer-events-none"
                  )}
                  onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
                  onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
                  onDragOver={(e) => { e.preventDefault(); }}
                  onDrop={(e) => { e.preventDefault(); setDragActive(false); handleFileUpload(e.dataTransfer.files); }}
                >
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={(e) => handleFileUpload(e.target.files!)}
                    className="hidden"
                    id="invoice-upload"
                    disabled={isUploading}
                  />
                  <label htmlFor="invoice-upload" className="cursor-pointer">
                    <Upload className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                    <p className="text-lg font-medium mb-1">Drop invoice here or click to browse</p>
                    <p className="text-sm text-muted-foreground">PDF, PNG, JPG up to 9MB</p>
                  </label>

                  {isUploading && (
                    <div className="mt-4 flex items-center justify-center gap-3">
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                      <span>Uploading securely...</span>
                    </div>
                  )}
                </div>

                <div className="mt-6 p-4 bg-muted/50 rounded-lg space-y-3">
                  <h4 className="font-medium flex items-center gap-2">
                    <Sparkles className="h-4 w-4" />
                    How it works
                  </h4>
                  <ul className="text-sm text-muted-foreground space-y-2">
                    <li className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-primary"></span>Upload your invoice (PDF or image)</li>
                    <li className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-primary"></span>File is validated on the server</li>
                    <li className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-primary"></span>Invoice is stored under your company workspace</li>
                    <li className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-primary"></span>View your upload history below</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            {/* Extraction Preview */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5" />
                  AI Extraction Preview
                </CardTitle>
                <CardDescription>
                  Review extracted data before adding to subscriptions
                </CardDescription>
              </CardHeader>
              <CardContent>
                {previewUploadId && extractedPreview ? (
                  <div className="space-y-4">
                    <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
                      <div className="flex items-center gap-2 mb-2">
                        <Sparkles className="h-5 w-5 text-yellow-600" />
                        <span className="font-medium">Demo Extraction (Simulated)</span>
                      </div>
                      <p className="text-sm text-yellow-700 dark:text-yellow-400">
                        This is simulated demo data, not real AI extraction.
                        Real NVIDIA API integration is planned for Phase 2.
                      </p>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <Label>Tool Name</Label>
                        <p className="font-medium">{extractedPreview.tool_name || "Not detected"}</p>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <Label>Amount</Label>
                          <p className="font-medium">
                            {extractedPreview.amount ? formatCurrency(extractedPreview.amount, extractedPreview.currency || "USD") : "Not detected"}
                          </p>
                        </div>
                        <div>
                          <Label>Billing Cycle</Label>
                          <p className="font-medium capitalize">{extractedPreview.billing_cycle || "Not detected"}</p>
                        </div>
                      </div>
                      <div>
                        <Label>Renewal Date</Label>
                        <p className="font-medium">{extractedPreview.renewal_date ? formatDate(extractedPreview.renewal_date) : "Not detected"}</p>
                      </div>
                      <div>
                        <Label>Category</Label>
                        <p className="font-medium">{extractedPreview.category || "Not detected"}</p>
                      </div>
                    </div>

                    <div className="flex gap-3 pt-4 border-t">
                      <Button className="flex-1" onClick={() => handleCreateSubscription({ ...uploads.find(u => u.id === previewUploadId)!, extracted_data: extractedPreview } as InvoiceUpload)}>
                        <Plus className="h-4 w-4 mr-2" />
                        Add as Subscription
                      </Button>
                      <Button variant="outline" onClick={() => { setPreviewUploadId(null); setExtractedPreview(null); }}>
                        Dismiss
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Sparkles className="h-16 w-16 mx-auto text-muted-foreground/30 mb-4" />
                    <h3 className="text-lg font-medium mb-2">No extraction to preview</h3>
                    <p className="text-muted-foreground text-sm">
                      Upload an invoice to see extracted subscription details here.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Upload History
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="py-8 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
                </div>
              ) : uploads.length === 0 ? (
                <div className="py-12 text-center">
                  <FileText className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="text-lg font-medium mb-1">No uploads yet</h3>
                  <p className="text-muted-foreground text-sm mb-4">Upload your first invoice to get started</p>
                  <Button onClick={() => setActiveTab("upload")} className="gap-2">
                    <Upload className="h-4 w-4" />
                    Upload Invoice
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {uploads.map((upload) => {
                    const statusConfig = getStatusConfig(upload.extraction_status);
                    const StatusIcon = statusConfig.icon;
                    const canCreateSubscription = upload.extraction_status === "completed" && upload.extracted_data && !upload.created_subscription_id;

                    return (
                      <div key={upload.id} className="flex items-center justify-between p-4 rounded-lg border hover:bg-accent/50 transition-colors">
                        <div className="flex items-center gap-4 min-w-0 flex-1">
                          <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center shrink-0">
                            {upload.file_type === "application/pdf" ? (
                              <FileText className="h-6 w-6 text-red-500" />
                            ) : (
                              <FileText className="h-6 w-6 text-blue-500" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium truncate">{upload.file_name}</p>
                            <p className="text-sm text-muted-foreground">
                              {(upload.file_size / 1024).toFixed(1)} KB • {formatDate(upload.created_at)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge variant="outline" className={statusConfig.color + " gap-1"}>
                            <StatusIcon className="h-3 w-3" />
                            {statusConfig.label}
                          </Badge>

                          {upload.extraction_status === "failed" && upload.error_message && (
                            <Badge variant="destructive" className="text-xs">
                              {upload.error_message}
                            </Badge>
                          )}

                          {canCreateSubscription && (
                            <Button
                              type="button"
                              size="sm"
                              className="gap-1"
                              onClick={() => {
                                handleCreateSubscription(upload);
                                router.push("/dashboard/subscriptions");
                              }}
                            >
                              <Plus className="h-3 w-3" />
                              Add
                            </Button>
                          )}

                          {upload.created_subscription_id && (
                            <Badge variant="secondary" className="gap-1">
                              <CreditCard className="h-3 w-3" />
                              Added
                            </Badge>
                          )}

                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteUpload(upload.id)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
