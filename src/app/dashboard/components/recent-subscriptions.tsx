"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, ExternalLink, CreditCard, TrendingDown, XCircle } from "lucide-react";
import { formatCurrency, formatDate, getMonthlyAmount } from "@/lib/utils";
import Link from "next/link";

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
  created_at: string;
}

interface RecentSubscriptionsProps {
  subscriptions: Subscription[];
}

const wasteStatusConfig = {
  active: { label: "Active", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400", icon: CreditCard },
  low_usage: { label: "Low Usage", color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400", icon: TrendingDown },
  unused: { label: "Unused", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400", icon: XCircle },
};

export function RecentSubscriptions({ subscriptions }: RecentSubscriptionsProps) {
  if (subscriptions.length === 0) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Recent Subscriptions
          </CardTitle>
          <Link href="/dashboard/subscriptions?tab=add">
            <button className="text-sm font-medium text-primary hover:underline flex items-center gap-1">
              Add Subscription
              <Plus className="h-4 w-4" />
            </button>
          </Link>
        </CardHeader>
        <CardContent className="py-8 text-center">
          <CreditCard className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium mb-1">No subscriptions yet</h3>
          <p className="text-muted-foreground text-sm mb-4">
            Start tracking your SaaS tools to see them here.
          </p>
          <Link href="/dashboard/subscriptions?tab=add">
            <button className="text-primary hover:underline text-sm font-medium flex items-center gap-1 mx-auto">
              Add your first subscription
              <Plus className="h-4 w-4" />
            </button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="h-5 w-5" />
          Recent Subscriptions
        </CardTitle>
        <Link href="/dashboard/subscriptions">
          <button className="text-sm font-medium text-primary hover:underline flex items-center gap-1">
            View All
            <ExternalLink className="h-4 w-4" />
          </button>
        </Link>
      </CardHeader>
      <CardContent className="p-0">
        <div className="divide-y">
          {subscriptions.map((sub) => {
            const wasteConfig = wasteStatusConfig[sub.waste_status];
            const WasteIcon = wasteConfig.icon;
            const monthlyAmount = getMonthlyAmount(sub.amount, sub.billing_cycle);

            return (
              <Link
                key={sub.id}
                href={`/dashboard/subscriptions/${sub.id}`}
                className="flex items-center justify-between p-4 hover:bg-accent/50 transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  {sub.logo_url ? (
                    <img
                      src={sub.logo_url}
                      alt={sub.name}
                      className="h-10 w-10 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center">
                      <CreditCard className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-medium truncate">{sub.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {sub.category && `${sub.category} • `}
                      {formatCurrency(sub.amount, sub.currency)}/{sub.billing_cycle}
                      {sub.billing_cycle === "yearly" && ` (~${formatCurrency(monthlyAmount, sub.currency)}/mo)`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right hidden sm:block">
                    <p className="font-medium">{formatDate(sub.renewal_date)}</p>
                    <p className="text-xs text-muted-foreground">
                      Added {formatDate(sub.created_at)}
                    </p>
                  </div>
                  <Badge variant="outline" className={wasteConfig.color + " text-xs gap-1"}>
                    <WasteIcon className="h-3 w-3" />
                    {wasteConfig.label}
                  </Badge>
                  <ExternalLink className="h-4 w-4 text-muted-foreground" />
                </div>
              </Link>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}