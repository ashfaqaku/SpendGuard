"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  DollarSign,
  CreditCard,
  AlertTriangle,
  Download,
  Loader2,
  Calendar,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { formatCurrency, formatDate, getMonthlyAmount } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface Subscription {
  id: string;
  name: string;
  amount: number;
  currency: string;
  billing_cycle: "monthly" | "yearly";
  renewal_date: string;
  category: string | null;
  waste_status: "active" | "low_usage" | "unused";
  is_active: boolean;
  created_at: string;
}

interface MonthlySpendData {
  month: string;
  spend: number;
}

interface CategorySpendData {
  category: string;
  spend: number;
  count: number;
}

interface WasteData {
  status: string;
  count: number;
  spend: number;
}

const COLORS = [
  "#3b82f6", // blue
  "#10b981", // green
  "#f59e0b", // amber
  "#ef4444", // red
  "#8b5cf6", // violet
  "#ec4899", // pink
  "#06b6d4", // cyan
  "#84cc16", // lime
];

export default function ReportsPage() {
  const supabase = createClient();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<"6m" | "12m" | "all">("12m");

  useEffect(() => {
    fetchSubscriptions();
  }, []);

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

      const { data, error } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("company_id", userData.company_id)
        .eq("is_active", true);

      if (error) throw error;
      setSubscriptions(data || []);
    } catch (error) {
      console.error("Error fetching subscriptions:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Calculate monthly spend for chart
  const getMonthlySpendData = (): MonthlySpendData[] => {
    const months: MonthlySpendData[] = [];
    const now = new Date();

    const rangeMonths = timeRange === "6m" ? 6 : timeRange === "12m" ? 12 : 24;

    for (let i = rangeMonths - 1; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });

      let monthSpend = 0;
      subscriptions.forEach((sub) => {
        const createdDate = new Date(sub.created_at);
        if (createdDate <= date) {
          monthSpend += getMonthlyAmount(sub.amount, sub.billing_cycle);
        }
      });

      months.push({ month: monthKey, spend: Math.round(monthSpend * 100) / 100 });
    }

    return months;
  };

  // Calculate category spend
  const getCategorySpendData = (): CategorySpendData[] => {
    const categoryMap = new Map<string, { spend: number; count: number }>();

    subscriptions.forEach((sub) => {
      const category = sub.category || "Uncategorized";
      const monthlyAmount = getMonthlyAmount(sub.amount, sub.billing_cycle);
      const existing = categoryMap.get(category) || { spend: 0, count: 0 };
      categoryMap.set(category, {
        spend: existing.spend + monthlyAmount,
        count: existing.count + 1,
      });
    });

    return Array.from(categoryMap.entries())
      .map(([category, data]) => ({ category, ...data }))
      .sort((a, b) => b.spend - a.spend);
  };

  // Calculate waste data
  const getWasteData = (): WasteData[] => {
    const wasteMap = {
      active: { count: 0, spend: 0 },
      low_usage: { count: 0, spend: 0 },
      unused: { count: 0, spend: 0 },
    };

    subscriptions.forEach((sub) => {
      const monthlyAmount = getMonthlyAmount(sub.amount, sub.billing_cycle);
      wasteMap[sub.waste_status].count++;
      wasteMap[sub.waste_status].spend += monthlyAmount;
    });

    return [
      { status: "Active", count: wasteMap.active.count, spend: wasteMap.active.spend },
      { status: "Low Usage", count: wasteMap.low_usage.count, spend: wasteMap.low_usage.spend },
      { status: "Unused", count: wasteMap.unused.count, spend: wasteMap.unused.spend },
    ];
  };

  // Summary stats
  const totalMonthlySpend = subscriptions.reduce((sum, s) => sum + getMonthlyAmount(s.amount, s.billing_cycle), 0);
  const totalTools = subscriptions.length;
  const wastedTools = subscriptions.filter(s => s.waste_status !== "active").length;
  const estimatedWaste = subscriptions
    .filter(s => s.waste_status !== "active")
    .reduce((sum, s) => sum + getMonthlyAmount(s.amount, s.billing_cycle), 0);
  const categories = new Set(subscriptions.map(s => s.category || "Uncategorized")).size;

  const monthlySpendData = getMonthlySpendData();
  const categorySpendData = getCategorySpendData();
  const wasteData = getWasteData();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
            <p className="text-muted-foreground mt-1">Analytics and insights on your SaaS spend</p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}><CardContent className="p-6 h-24"><Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mt-4" /></CardContent></Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
          <p className="text-muted-foreground mt-1">Analytics and insights on your SaaS spend</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={timeRange} onValueChange={(value: "6m" | "12m" | "all") => setTimeRange(value)}>
            <SelectTrigger className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="6m">Last 6 months</SelectItem>
              <SelectItem value="12m">Last 12 months</SelectItem>
              <SelectItem value="all">All time</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" className="gap-2">
            <Download className="h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Monthly Spend</p>
                <p className="text-3xl font-bold">{formatCurrency(totalMonthlySpend)}</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <DollarSign className="h-6 w-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Active Tools</p>
                <p className="text-3xl font-bold">{totalTools}</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <CreditCard className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Categories</p>
                <p className="text-3xl font-bold">{categories}</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <BarChart3 className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Est. Monthly Waste</p>
                <p className="text-3xl font-bold text-destructive">{formatCurrency(estimatedWaste)}</p>
                <p className="text-xs text-muted-foreground">{wastedTools} tools flagged</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-destructive/10 flex items-center justify-center">
                <AlertTriangle className="h-6 w-6 text-destructive" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Monthly Spend Trend */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Monthly Spend Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySpendData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis type="number" tickFormatter={(v) => formatCurrency(v)} />
                  <YAxis dataKey="month" type="category" width={60} />
                  <Tooltip
                    formatter={(value: number) => [formatCurrency(value), "Monthly Spend"]}
                    contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px" }}
                  />
                  <Bar dataKey="spend" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-xs text-muted-foreground mt-2 text-center">
              Based on subscription creation dates. Actual historical spend may vary.
            </p>
          </CardContent>
        </Card>

        {/* Spend by Category */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Spend by Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categorySpendData.length > 0 ? categorySpendData : [{ category: "No data", spend: 1 }]}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="spend"
                    nameKey="category"
                    label={({ category, spend, percent }) => `${category}: ${formatCurrency(spend)} (${(percent * 100).toFixed(0)}%)`}
                    labelLine={false}
                  >
                    {categorySpendData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => [formatCurrency(value), "Spend"]}
                    contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            {categorySpendData.length === 0 && (
              <p className="text-center text-muted-foreground py-8">No category data available</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Waste Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Waste Status Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={wasteData.filter(d => d.count > 0).length > 0 ? wasteData.filter(d => d.count > 0) : [{ status: "No data", count: 1 }]}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="count"
                    nameKey="status"
                    label={({ status, count, percent }) => `${status}: ${count} (${(percent * 100).toFixed(0)}%)`}
                    labelLine={false}
                  >
                    <Cell fill="#3b82f6" /> {/* Active - blue */}
                    <Cell fill="#f59e0b" /> {/* Low Usage - amber */}
                    <Cell fill="#ef4444" /> {/* Unused - red */}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => [value, "Tools"]}
                    contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid gap-2 md:grid-cols-3 mt-4">
              {wasteData.map((item, index) => (
                <div key={item.status} className="p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-2 mb-1">
                    <div
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    <span className="text-sm font-medium">{item.status}</span>
                  </div>
                  <p className="text-2xl font-bold">{item.count} tools</p>
                  <p className="text-sm text-muted-foreground">{formatCurrency(item.spend)}/mo</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Top Subscriptions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Top Subscriptions by Cost
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-[300px] overflow-y-auto">
              {subscriptions
                .sort((a, b) => getMonthlyAmount(b.amount, b.billing_cycle) - getMonthlyAmount(a.amount, a.billing_cycle))
                .slice(0, 10)
                .map((sub, index) => {
                  const monthlyAmount = getMonthlyAmount(sub.amount, sub.billing_cycle);
                  const wasteConfig = {
                    active: { color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
                    low_usage: { color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" },
                    unused: { color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" },
                  }[sub.waste_status];

                  return (
                    <div key={sub.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="text-sm font-medium text-muted-foreground w-6 text-right">{index + 1}.</span>
                        <div>
                          <p className="font-medium truncate max-w-[200px]">{sub.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {sub.category && `${sub.category} • `}
                            {formatCurrency(sub.amount, sub.currency)}/{sub.billing_cycle}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-right min-w-[80px]">{formatCurrency(monthlyAmount)}/mo</span>
                        <Badge variant="outline" className={wasteConfig.color + " text-xs"}>
                          {sub.waste_status.replace("_", " ")}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              {subscriptions.length === 0 && (
                <p className="text-center text-muted-foreground py-8">No subscriptions to display</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Renewal Calendar */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Upcoming Renewals (Next 90 Days)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {subscriptions.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No subscriptions</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-3 font-medium text-muted-foreground">Tool</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">Category</th>
                    <th className="text-right p-3 font-medium text-muted-foreground">Monthly Cost</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">Renewal Date</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">Days Until</th>
                    <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {subscriptions
                    .filter((s) => {
                      const days = Math.ceil((new Date(s.renewal_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                      return days <= 90 && days >= 0;
                    })
                    .sort((a, b) => new Date(a.renewal_date).getTime() - new Date(b.renewal_date).getTime())
                    .map((sub) => {
                      const daysUntil = Math.ceil((new Date(sub.renewal_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                      const monthlyAmount = getMonthlyAmount(sub.amount, sub.billing_cycle);
                      let urgencyColor = "text-muted-foreground";
                      if (daysUntil <= 1) urgencyColor = "text-destructive";
                      else if (daysUntil <= 7) urgencyColor = "text-yellow-500";

                      return (
                        <tr key={sub.id} className="hover:bg-accent/50">
                          <td className="p-3 font-medium">{sub.name}</td>
                          <td className="p-3">{sub.category || <span className="text-muted-foreground">—</span>}</td>
                          <td className="p-3 text-right">{formatCurrency(monthlyAmount, sub.currency)}/mo</td>
                          <td className="p-3">{formatDate(sub.renewal_date)}</td>
                          <td className="p-3 font-medium {urgencyColor}">{daysUntil} days</td>
                          <td className="p-3">
                            <Badge variant="outline" className={(({
                              active: "bg-green-100 text-green-700",
                              low_usage: "bg-yellow-100 text-yellow-700",
                              unused: "bg-red-100 text-red-700",
                            }) as Record<string, string>)[sub.waste_status] + " dark:bg-green-900/30 dark:text-green-400"}>
                              {sub.waste_status.replace("_", " ")}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}