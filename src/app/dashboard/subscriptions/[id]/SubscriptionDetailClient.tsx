"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  CreditCard,
  Calendar,
  DollarSign,
  Tag,
  Globe,
  Edit,
  Trash2,
  Save,
  X,
  Loader2,
  ExternalLink,
  AlertTriangle,
  TrendingDown,
  XCircle,
  ArrowLeft,
} from "lucide-react";
import { formatCurrency, formatDate, getMonthlyAmount } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface Subscription {
  id: string;
  name: string;
  amount: number;
  currency: string;
  billing_cycle: "monthly" | "yearly";
  renewal_date: string;
  category: string | null;
  logo_url: string | null;
  waste_status: "active" | "low_usage" | "unused";
  is_active: boolean;
  created_at: string;
  website_url: string | null;
  notes: string | null;
}

interface SubscriptionDetailClientProps {
  subscription: Subscription;
  canEdit: boolean;
  userId: string;
}

const wasteStatusConfig = {
  active: { label: "Active", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400", icon: CreditCard },
  low_usage: { label: "Low Usage", color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400", icon: TrendingDown },
  unused: { label: "Unused", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400", icon: XCircle },
};

export function SubscriptionDetailClient({ subscription, canEdit, userId }: SubscriptionDetailClientProps) {
  const router = useRouter();
  const supabase = createClient();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [formData, setFormData] = useState({
    name: subscription.name,
    amount: subscription.amount.toString(),
    currency: subscription.currency,
    billing_cycle: subscription.billing_cycle,
    renewal_date: subscription.renewal_date,
    category: subscription.category || "",
    website_url: subscription.website_url || "",
    logo_url: subscription.logo_url || "",
    notes: subscription.notes || "",
    waste_status: subscription.waste_status,
  });

  const monthlyAmount = getMonthlyAmount(subscription.amount, subscription.billing_cycle);
  const wasteConfig = wasteStatusConfig[subscription.waste_status];
  const WasteIcon = wasteConfig.icon;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setIsSaving(true);

    try {
      const { error } = await supabase.from("subscriptions").update({
        name: formData.name,
        amount: parseFloat(formData.amount),
        currency: formData.currency,
        billing_cycle: formData.billing_cycle,
        renewal_date: formData.renewal_date,
        category: formData.category || null,
        website_url: formData.website_url || null,
        logo_url: formData.logo_url || null,
        notes: formData.notes || null,
        waste_status: formData.waste_status,
      }).eq("id", subscription.id);

      if (error) throw error;

      toast({ title: "Success!", description: "Subscription updated" });
      setIsEditing(false);
      router.refresh();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to update subscription";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this subscription? This action cannot be undone.")) return;
    setIsDeleting(true);

    try {
      const { error } = await supabase.from("subscriptions").update({ is_active: false }).eq("id", subscription.id);
      if (error) throw error;
      toast({ title: "Success", description: "Subscription deleted" });
      router.push("/dashboard/subscriptions");
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete subscription", variant: "destructive" });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCancelEdit = () => {
    setFormData({
      name: subscription.name,
      amount: subscription.amount.toString(),
      currency: subscription.currency,
      billing_cycle: subscription.billing_cycle,
      renewal_date: subscription.renewal_date,
      category: subscription.category || "",
      website_url: subscription.website_url || "",
      logo_url: subscription.logo_url || "",
      notes: subscription.notes || "",
      waste_status: subscription.waste_status,
    });
    setIsEditing(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Link href="/dashboard/subscriptions" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" />
          Back to Subscriptions
        </Link>
        <div className="flex items-center gap-2">
          {canEdit && !isEditing && (
            <Button variant="outline" onClick={() => setIsEditing(true)} className="gap-2">
              <Edit className="h-4 w-4" />
              Edit
            </Button>
          )}
          {canEdit && isEditing && (
            <>
              <Button variant="outline" onClick={handleCancelEdit} disabled={isSaving}>
                <X className="h-4 w-4" />
                Cancel
              </Button>
              <Button onClick={handleSave} loading={isSaving}>
                <Save className="h-4 w-4" />
                Save
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column - Main Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Subscription Header */}
          <Card>
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                {subscription.logo_url ? (
                  <img src={subscription.logo_url} alt={subscription.name} className="h-16 w-16 rounded-xl object-cover" />
                ) : (
                  <div className="h-16 w-16 rounded-xl bg-muted flex items-center justify-center">
                    <CreditCard className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h1 className="text-2xl font-bold truncate">{subscription.name}</h1>
                    <Badge className={cn("h-8", wasteConfig.color)} variant="outline">
                      <WasteIcon className="h-4 w-4 mr-1" />
                      {wasteConfig.label}
                    </Badge>
                    {subscription.website_url && (
                      <a
                        href={subscription.website_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline text-sm flex items-center gap-1"
                      >
                        <ExternalLink className="h-3 w-3" />
                        Visit Website
                      </a>
                    )}
                  </div>
                  {subscription.category && (
                    <p className="text-muted-foreground mt-1 flex items-center gap-1">
                      <Tag className="h-4 w-4" />
                      {subscription.category}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Cost & Billing */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Cost & Billing
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isEditing ? (
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="amount">Amount</Label>
                      <Input
                        id="amount"
                        type="number"
                        step="0.01"
                        min="0"
                        value={formData.amount}
                        onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="currency">Currency</Label>
                      <Select value={formData.currency} onValueChange={(v) => setFormData({ ...formData, currency: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="USD">USD ($)</SelectItem>
                          <SelectItem value="EUR">EUR (€)</SelectItem>
                          <SelectItem value="GBP">GBP (£)</SelectItem>
                          <SelectItem value="INR">INR (₹)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="billing_cycle">Billing Cycle</Label>
                      <Select value={formData.billing_cycle} onValueChange={(v) => setFormData({ ...formData, billing_cycle: v as "monthly" | "yearly" })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="monthly">Monthly</SelectItem>
                          <SelectItem value="yearly">Yearly</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="renewal_date">Renewal Date</Label>
                      <Input
                        id="renewal_date"
                        type="date"
                        value={formData.renewal_date}
                        onChange={(e) => setFormData({ ...formData, renewal_date: e.target.value })}
                        required
                        min={new Date().toISOString().split("T")[0]}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <div className="p-4 bg-muted/50 rounded-lg">
                    <p className="text-sm text-muted-foreground">Amount</p>
                    <p className="text-2xl font-bold">{formatCurrency(subscription.amount, subscription.currency)}</p>
                  </div>
                  <div className="p-4 bg-muted/50 rounded-lg">
                    <p className="text-sm text-muted-foreground">Billing Cycle</p>
                    <p className="text-xl font-bold capitalize">{subscription.billing_cycle}</p>
                  </div>
                  <div className="p-4 bg-muted/50 rounded-lg">
                    <p className="text-sm text-muted-foreground">Monthly Equivalent</p>
                    <p className="text-xl font-bold">{formatCurrency(monthlyAmount, subscription.currency)}/mo</p>
                  </div>
                  <div className="p-4 bg-muted/50 rounded-lg">
                    <p className="text-sm text-muted-foreground">Next Renewal</p>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-5 w-5 text-muted-foreground" />
                      <p className="text-xl font-bold">{formatDate(subscription.renewal_date)}</p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Details */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tag className="h-5 w-5" />
                Details
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isEditing ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Tool Name</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="category">Category</Label>
                    <Select value={formData.category} onValueChange={(v) => setFormData({ ...formData, category: v })}>
                      <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                      <SelectContent>
                        {[
                          "Development", "Design", "Marketing", "Sales", "Productivity",
                          "Communication", "Analytics", "Security", "Infrastructure", "AI & ML", "Other"
                        ].map((cat) => (
                          <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="website_url">Website URL</Label>
                    <Input
                      id="website_url"
                      type="url"
                      value={formData.website_url}
                      onChange={(e) => setFormData({ ...formData, website_url: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="logo_url">Logo URL</Label>
                    <Input
                      id="logo_url"
                      type="url"
                      value={formData.logo_url}
                      onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="notes">Notes</Label>
                    <Input
                      id="notes"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="waste_status">Usage Status</Label>
                    <Select value={formData.waste_status} onValueChange={(v) => setFormData({ ...formData, waste_status: v as "active" | "low_usage" | "unused" })}>
                      <SelectTrigger className={cn(wasteStatusConfig[formData.waste_status as keyof typeof wasteStatusConfig].color)}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active"><CreditCard className="h-4 w-4 mr-2 text-green-500" /> Active</SelectItem>
                        <SelectItem value="low_usage"><TrendingDown className="h-4 w-4 mr-2 text-yellow-500" /> Low Usage</SelectItem>
                        <SelectItem value="unused"><XCircle className="h-4 w-4 mr-2 text-destructive" /> Unused</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                    <Globe className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Website</p>
                      {subscription.website_url ? (
                        <a href={subscription.website_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                          {subscription.website_url}
                        </a>
                      ) : (
                        <p className="text-muted-foreground">Not provided</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                    <Tag className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Category</p>
                      <p>{subscription.category || <span className="text-muted-foreground">Not specified</span>}</p>
                    </div>
                  </div>
                  {subscription.notes && (
                    <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                      <Tag className="h-5 w-5 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-sm text-muted-foreground">Notes</p>
                        <p className="whitespace-pre-wrap">{subscription.notes}</p>
                      </div>
                    </div>
                  )}
                  {!subscription.website_url && !subscription.category && !subscription.notes && (
                    <p className="text-muted-foreground text-center py-4">No additional details provided</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Danger Zone */}
          {canEdit && (
            <Card className="border-destructive/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-destructive">
                  <Trash2 className="h-5 w-5" />
                  Danger Zone
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  Deleting this subscription will remove it from your dashboard and stop tracking its renewals.
                  This action cannot be undone.
                </p>
                <Button variant="destructive" onClick={handleDelete} loading={isDeleting}>
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Subscription
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column - Sidebar Info */}
        <div className="space-y-6">
          {/* Status Card */}
          <Card>
            <CardContent className="p-6">
              <div className="text-center">
                <div className={cn("mx-auto mb-4 h-16 w-16 rounded-full flex items-center justify-center", wasteConfig.color || "bg-primary/10")}>
                  <WasteIcon className={cn("h-8 w-8", wasteConfig.color.replace("bg-", "text-").replace("dark:bg-", "dark:text-"))} />
                </div>
                <h3 className="text-lg font-medium mb-1">Current Status</h3>
                <Badge className={cn(wasteConfig.color, "text-lg px-4 py-2")} variant="outline">
                  {wasteConfig.label}
                </Badge>
                <p className="text-sm text-muted-foreground mt-3">
                  {subscription.waste_status === "active"
                    ? "This tool is actively used. Keep tracking!"
                    : subscription.waste_status === "low_usage"
                    ? "Consider reviewing if this tool is still needed."
                    : "Recommend cancelling this subscription to save money."}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-3">
                  <DollarSign className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Monthly Cost</p>
                    <p className="font-medium">{formatCurrency(monthlyAmount, subscription.currency)}</p>
                  </div>
                </div>
              </div>
              <div className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-3">
                  <Calendar className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Renewal Date</p>
                    <p className="font-medium">{formatDate(subscription.renewal_date)}</p>
                  </div>
                </div>
              </div>
              <div className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-3">
                  <Tag className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Added On</p>
                    <p className="font-medium">{formatDate(subscription.created_at)}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Waste Impact */}
          {subscription.waste_status !== "active" && (
            <Card className="border-destructive/50 bg-destructive/5">
              <CardContent className="p-6">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="h-6 w-6 text-destructive" />
                  <div>
                    <h4 className="font-medium text-destructive">Potential Waste</h4>
                    <p className="text-sm text-muted-foreground">
                      This tool is marked as <strong>{wasteConfig.label.toLowerCase()}</strong>.
                      Estimated monthly waste: <strong>{formatCurrency(monthlyAmount, subscription.currency)}</strong>
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}