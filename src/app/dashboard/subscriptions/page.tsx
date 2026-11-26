"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus,
  Search,
  Filter,
  CreditCard,
  TrendingDown,
  XCircle,
  Calendar,
  DollarSign,
  MoreVertical,
  Edit,
  Trash2,
  ExternalLink,
  Loader2,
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

const categories = [
  "Development",
  "Design",
  "Marketing",
  "Sales",
  "Productivity",
  "Communication",
  "Analytics",
  "Security",
  "Infrastructure",
  "AI & ML",
  "Other",
];

const wasteStatusConfig = {
  active: { label: "Active", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400", icon: CreditCard },
  low_usage: { label: "Low Usage", color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400", icon: TrendingDown },
  unused: { label: "Unused", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400", icon: XCircle },
};

function SubscriptionsFallback() {
  return (
    <div className="p-6">
      <p className="text-sm text-muted-foreground">Loading...</p>
    </div>
  );
}

export default function SubscriptionsPage() {
  return (
    <Suspense fallback={<SubscriptionsFallback />}>
      <SubscriptionsView />
    </Suspense>
  );
}

function SubscriptionsView() {
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") || "all";
  const supabase = createClient();

  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterWasteStatus, setFilterWasteStatus] = useState("");
  const [showAddForm, setShowAddForm] = useState(activeTab === "add");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    amount: "",
    currency: "USD",
    billing_cycle: "monthly" as "monthly" | "yearly",
    renewal_date: "",
    category: "",
    website_url: "",
    logo_url: "",
    notes: "",
    waste_status: "active" as "active" | "low_usage" | "unused",
  });

  // Fetch subscriptions
  const fetchSubscriptions = async () => {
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

      let query = supabase
        .from("subscriptions")
        .select("*")
        .eq("company_id", userData.company_id)
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      const { data, error } = await query;
      if (error) throw error;
      setSubscriptions(data || []);
    } catch (error) {
      console.error("Error fetching subscriptions:", error);
      toast({ title: "Error", description: "Failed to load subscriptions", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  // Handle add subscription
  const handleAddSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from("profiles")
        .select("company_id")
        .eq("id", user.id)
        .single();

      if (!userData?.company_id) return;

      const { error } = await supabase.from("subscriptions").insert({
        company_id: userData.company_id,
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
        created_by: user.id,
      });

      if (error) throw error;

      toast({ title: "Success!", description: "Subscription added successfully" });
      setShowAddForm(false);
      setFormData({
        name: "",
        amount: "",
        currency: "USD",
        billing_cycle: "monthly",
        renewal_date: "",
        category: "",
        website_url: "",
        logo_url: "",
        notes: "",
        waste_status: "active",
      });
      fetchSubscriptions();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to add subscription";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle delete subscription
  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this subscription?")) return;
    setDeletingId(id);

    try {
      const { error } = await supabase.from("subscriptions").update({ is_active: false }).eq("id", id);
      if (error) throw error;
      toast({ title: "Success", description: "Subscription deleted" });
      fetchSubscriptions();
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete subscription", variant: "destructive" });
    } finally {
      setDeletingId(null);
    }
  };

  // Handle waste status change
  const handleWasteStatusChange = async (id: string, waste_status: "active" | "low_usage" | "unused") => {
    try {
      const { error } = await supabase.from("subscriptions").update({ waste_status }).eq("id", id);
      if (error) throw error;
      toast({ title: "Success", description: "Status updated" });
      fetchSubscriptions();
    } catch (error) {
      toast({ title: "Error", description: "Failed to update status", variant: "destructive" });
    }
  };

  // Filter subscriptions
  const filteredSubscriptions = subscriptions.filter((sub) => {
    const matchesSearch =
      sub.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sub.category?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !filterCategory || sub.category === filterCategory;
    const matchesWasteStatus = !filterWasteStatus || sub.waste_status === filterWasteStatus;
    return matchesSearch && matchesCategory && matchesWasteStatus;
  });

  // Stats
  const activeCount = subscriptions.filter((s) => s.waste_status === "active").length;
  const lowUsageCount = subscriptions.filter((s) => s.waste_status === "low_usage").length;
  const unusedCount = subscriptions.filter((s) => s.waste_status === "unused").length;
  const totalMonthlySpend = subscriptions.reduce((sum, s) => sum + getMonthlyAmount(s.amount, s.billing_cycle), 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Subscriptions</h1>
          <p className="text-muted-foreground mt-1">Manage your SaaS tools and subscriptions</p>
        </div>
        {!showAddForm && (
          <Button onClick={() => setShowAddForm(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Add Subscription
          </Button>
        )}
      </div>

      {/* Stats Row */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Monthly Spend</p>
                <p className="text-2xl font-bold">{formatCurrency(totalMonthlySpend)}</p>
              </div>
              <DollarSign className="h-8 w-8 text-primary/50" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Active Tools</p>
                <p className="text-2xl font-bold">{activeCount}</p>
              </div>
              <CreditCard className="h-8 w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Low Usage</p>
                <p className="text-2xl font-bold text-yellow-600">{lowUsageCount}</p>
              </div>
              <TrendingDown className="h-8 w-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Unused</p>
                <p className="text-2xl font-bold text-destructive">{unusedCount}</p>
              </div>
              <XCircle className="h-8 w-8 text-destructive" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={showAddForm ? "add" : activeTab} onValueChange={(v) => setShowAddForm(v === "add")}>
        <TabsList className="w-full">
          <TabsTrigger value="all" className="flex-1">All ({subscriptions.length})</TabsTrigger>
          <TabsTrigger value="active" className="flex-1">Active ({activeCount})</TabsTrigger>
          <TabsTrigger value="low_usage" className="flex-1">Low Usage ({lowUsageCount})</TabsTrigger>
          <TabsTrigger value="unused" className="flex-1">Unused ({unusedCount})</TabsTrigger>
          <TabsTrigger value="add" className="flex-1">
            <Plus className="h-4 w-4 mr-2" /> Add New
          </TabsTrigger>
        </TabsList>

        {/* Add Subscription Form */}
        <TabsContent value="add" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Add New Subscription</CardTitle>
              <CardDescription>Enter the details of the SaaS tool you want to track</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddSubscription} className="space-y-6 max-w-2xl">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="name">Tool Name *</Label>
                    <Input
                      id="name"
                      placeholder="e.g., Figma, Notion, Vercel"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="amount">Amount *</Label>
                    <Input
                      id="amount"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="29.00"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                      required
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="currency">Currency</Label>
                    <Select
                      value={formData.currency}
                      onValueChange={(v) => setFormData({ ...formData, currency: v })}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="USD" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="USD">USD ($)</SelectItem>
                        <SelectItem value="EUR">EUR (€)</SelectItem>
                        <SelectItem value="GBP">GBP (£)</SelectItem>
                        <SelectItem value="INR">INR (₹)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="billing_cycle">Billing Cycle *</Label>
                    <Select
                      value={formData.billing_cycle}
                      onValueChange={(v) => setFormData({ ...formData, billing_cycle: v as "monthly" | "yearly" })}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Monthly" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="yearly">Yearly</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="renewal_date">Renewal Date *</Label>
                    <Input
                      id="renewal_date"
                      type="date"
                      value={formData.renewal_date}
                      onChange={(e) => setFormData({ ...formData, renewal_date: e.target.value })}
                      required
                      disabled={isSubmitting}
                      min={new Date().toISOString().split("T")[0]}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="category">Category</Label>
                    <Select
                      value={formData.category}
                      onValueChange={(v) => setFormData({ ...formData, category: v })}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((cat) => (
                          <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="website_url">Website URL</Label>
                    <Input
                      id="website_url"
                      type="url"
                      placeholder="https://example.com"
                      value={formData.website_url}
                      onChange={(e) => setFormData({ ...formData, website_url: e.target.value })}
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="logo_url">Logo URL (optional)</Label>
                    <Input
                      id="logo_url"
                      type="url"
                      placeholder="https://example.com/logo.png"
                      value={formData.logo_url}
                      onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="notes">Notes</Label>
                    <Input
                      id="notes"
                      placeholder="Any additional notes..."
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="waste_status">Usage Status</Label>
                    <Select
                      value={formData.waste_status}
                      onValueChange={(v) => setFormData({ ...formData, waste_status: v as "active" | "low_usage" | "unused" })}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Active" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="low_usage">Low Usage</SelectItem>
                        <SelectItem value="unused">Unused</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowAddForm(false)}
                    disabled={isSubmitting}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" loading={isSubmitting}>
                    Add Subscription
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Subscriptions List */}
        <TabsContent value="all" className="mt-4">
          <SubscriptionsList
            subscriptions={filteredSubscriptions}
            isLoading={isLoading}
            onWasteStatusChange={handleWasteStatusChange}
            onDelete={handleDelete}
            deletingId={deletingId}
            activeFilter="all"
          />
        </TabsContent>

        <TabsContent value="active" className="mt-4">
          <SubscriptionsList
            subscriptions={filteredSubscriptions.filter((s) => s.waste_status === "active")}
            isLoading={isLoading}
            onWasteStatusChange={handleWasteStatusChange}
            onDelete={handleDelete}
            deletingId={deletingId}
            activeFilter="active"
          />
        </TabsContent>

        <TabsContent value="low_usage" className="mt-4">
          <SubscriptionsList
            subscriptions={filteredSubscriptions.filter((s) => s.waste_status === "low_usage")}
            isLoading={isLoading}
            onWasteStatusChange={handleWasteStatusChange}
            onDelete={handleDelete}
            deletingId={deletingId}
            activeFilter="low_usage"
          />
        </TabsContent>

        <TabsContent value="unused" className="mt-4">
          <SubscriptionsList
            subscriptions={filteredSubscriptions.filter((s) => s.waste_status === "unused")}
            isLoading={isLoading}
            onWasteStatusChange={handleWasteStatusChange}
            onDelete={handleDelete}
            deletingId={deletingId}
            activeFilter="unused"
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SubscriptionsList({
  subscriptions,
  isLoading,
  onWasteStatusChange,
  onDelete,
  deletingId,
  activeFilter,
}: {
  subscriptions: Subscription[];
  isLoading: boolean;
  onWasteStatusChange: (id: string, status: "active" | "low_usage" | "unused") => void;
  onDelete: (id: string) => void;
  deletingId: string | null;
  activeFilter: string;
}) {
  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="text-muted-foreground mt-2">Loading subscriptions...</p>
        </CardContent>
      </Card>
    );
  }

  if (subscriptions.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <CreditCard className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium mb-1">No subscriptions found</h3>
          <p className="text-muted-foreground text-sm mb-4">
            {activeFilter === "all"
              ? "Add your first subscription to get started"
              : `No subscriptions with status: ${activeFilter}`}
          </p>
          <Button onClick={() => window.location.href = "/dashboard/subscriptions?tab=add"} className="gap-2">
            <Plus className="h-4 w-4" />
            Add Subscription
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="text-left p-4 font-medium text-muted-foreground">Tool</th>
                <th className="text-left p-4 font-medium text-muted-foreground hidden md:table-cell">Category</th>
                <th className="text-right p-4 font-medium text-muted-foreground hidden lg:table-cell">Amount</th>
                <th className="text-left p-4 font-medium text-muted-foreground hidden md:table-cell">Billing</th>
                <th className="text-left p-4 font-medium text-muted-foreground">Renewal</th>
                <th className="text-left p-4 font-medium text-muted-foreground">Status</th>
                <th className="text-right p-4 font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {subscriptions.map((sub) => {
                const wasteConfig = wasteStatusConfig[sub.waste_status];
                const WasteIcon = wasteConfig.icon;
                const monthlyAmount = getMonthlyAmount(sub.amount, sub.billing_cycle);
                const isDeleting = deletingId === sub.id;

                return (
                  <tr key={sub.id} className="hover:bg-accent/50 transition-colors">
                    <td className="p-4">
                      <Link href={`/dashboard/subscriptions/${sub.id}`} className="flex items-center gap-3">
                        {sub.logo_url ? (
                          <img src={sub.logo_url} alt={sub.name} className="h-10 w-10 rounded-lg object-cover" />
                        ) : (
                          <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center">
                            <CreditCard className="h-5 w-5 text-muted-foreground" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium truncate max-w-xs">{sub.name}</p>
                          {sub.website_url && (
                            <a href={sub.website_url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1">
                              <ExternalLink className="h-3 w-3" />
                              Visit
                            </a>
                          )}
                        </div>
                      </Link>
                    </td>
                    <td className="p-4 hidden md:table-cell">
                      {sub.category ? (
                        <Badge variant="secondary" className="text-xs">{sub.category}</Badge>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </td>
                    <td className="p-4 text-right hidden lg:table-cell font-medium">
                      {formatCurrency(sub.amount, sub.currency)}
                      {sub.billing_cycle === "yearly" && (
                        <p className="text-xs text-muted-foreground">~{formatCurrency(monthlyAmount, sub.currency)}/mo</p>
                      )}
                    </td>
                    <td className="p-4 hidden md:table-cell">
                      <Badge variant="outline" className="text-xs">
                        {sub.billing_cycle === "monthly" ? "Monthly" : "Yearly"}
                      </Badge>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{formatDate(sub.renewal_date)}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <Select
                        value={sub.waste_status}
                        onValueChange={(v) => onWasteStatusChange(sub.id, v as "active" | "low_usage" | "unused")}
                      >
                        <SelectTrigger className={cn("w-full", wasteConfig.color, "h-8")}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="active">
                            <CreditCard className="h-4 w-4 mr-2 text-green-500" /> Active
                          </SelectItem>
                          <SelectItem value="low_usage">
                            <TrendingDown className="h-4 w-4 mr-2 text-yellow-500" /> Low Usage
                          </SelectItem>
                          <SelectItem value="unused">
                            <XCircle className="h-4 w-4 mr-2 text-destructive" /> Unused
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/dashboard/subscriptions/${sub.id}`}
                          className="text-muted-foreground hover:text-foreground"
                          title="View Details"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onDelete(sub.id)}
                          disabled={isDeleting}
                          className="text-destructive hover:text-destructive"
                          title="Delete"
                        >
                          {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}