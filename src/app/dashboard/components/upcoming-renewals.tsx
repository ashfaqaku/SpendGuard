"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, ArrowRight, ExternalLink } from "lucide-react";
import { formatDate, formatCurrency, getAlertLevel, getAlertLabel, getAlertColor } from "@/lib/utils";
import Link from "next/link";

interface Renewal {
  id: string;
  name: string;
  amount: number;
  currency: string;
  billing_cycle: "monthly" | "yearly";
  renewal_date: string;
  category: string | null;
  logo_url: string | null;
  alert_level: "overdue" | "today" | "7_days" | "30_days";
}

interface UpcomingRenewalsProps {
  renewals: Renewal[];
}

export function UpcomingRenewals({ renewals }: UpcomingRenewalsProps) {
  if (renewals.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Upcoming Renewals
          </CardTitle>
        </CardHeader>
        <CardContent className="py-8 text-center">
          <Calendar className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium mb-1">No upcoming renewals</h3>
          <p className="text-muted-foreground text-sm mb-4">
            You&apos;re all caught up! No renewals in the next 30 days.
          </p>
          <Link href="/dashboard/subscriptions?tab=add">
            <button className="text-primary hover:underline text-sm font-medium flex items-center gap-1 mx-auto">
              Add your first subscription
              <ArrowRight className="h-4 w-4" />
            </button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const sortedRenewals = [...renewals].sort(
    (a, b) => new Date(a.renewal_date).getTime() - new Date(b.renewal_date).getTime()
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Upcoming Renewals
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="divide-y">
          {sortedRenewals.map((renewal) => {
            const alertLevel = getAlertLevel(renewal.renewal_date);
            const isUrgent = alertLevel === "overdue" || alertLevel === "today" || alertLevel === "7_days";

            return (
              <Link
                key={renewal.id}
                href={`/dashboard/subscriptions/${renewal.id}`}
                className="flex items-center justify-between p-4 hover:bg-accent/50 transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  {renewal.logo_url ? (
                    <img
                      src={renewal.logo_url}
                      alt={renewal.name}
                      className="h-10 w-10 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center">
                      <Calendar className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-medium truncate">{renewal.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {renewal.category && `${renewal.category} • `}
                      {formatCurrency(renewal.amount, renewal.currency)}/{renewal.billing_cycle}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right hidden sm:block">
                    <p className="font-medium">{formatDate(renewal.renewal_date)}</p>
                    <Badge
                      variant={isUrgent ? "destructive" : "secondary"}
                      className={getAlertColor(alertLevel) + " text-xs"}
                    >
                      {getAlertLabel(alertLevel)}
                    </Badge>
                  </div>
                  <ExternalLink className="h-4 w-4 text-muted-foreground" />
                </div>
              </Link>
            );
          })}
        </div>
        <div className="p-4 border-t">
          <Link
            href="/dashboard/subscriptions"
            className="text-sm font-medium text-primary hover:underline flex items-center gap-1"
          >
            View all renewals
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}