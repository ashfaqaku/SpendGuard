"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, TrendingDown, CheckCircle } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface WasteSummaryProps {
  lowUsageCount: number;
  unusedCount: number;
  estimatedMonthlyWaste: number;
}

export function WasteSummary({
  lowUsageCount,
  unusedCount,
  estimatedMonthlyWaste,
}: WasteSummaryProps) {
  const totalWasted = lowUsageCount + unusedCount;

  if (totalWasted === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-500" />
            Waste Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="py-8 text-center">
          <CheckCircle className="h-12 w-12 mx-auto text-green-500 mb-4" />
          <h3 className="text-lg font-medium mb-1">No waste detected!</h3>
          <p className="text-muted-foreground text-sm mb-4">
            All your tools are actively used. Great job!
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-destructive" />
          Waste Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Total Waste Amount */}
        <div className="text-center p-4 bg-destructive/5 rounded-lg">
          <p className="text-sm text-muted-foreground">Est. Monthly Waste</p>
          <p className="text-3xl font-bold text-destructive">
            {formatCurrency(estimatedMonthlyWaste)}
          </p>
        </div>

        {/* Breakdown */}
        <div className="space-y-3">
          {lowUsageCount > 0 && (
            <div className="flex items-center justify-between p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-yellow-100 dark:bg-yellow-900/40 flex items-center justify-center">
                  <TrendingDown className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
                </div>
                <div>
                  <p className="font-medium">Low Usage</p>
                  <p className="text-xs text-muted-foreground">Used rarely or not recently</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold text-yellow-600 dark:text-yellow-400">{lowUsageCount} tools</p>
                <Badge variant="secondary" className="text-xs">
                  Review recommended
                </Badge>
              </div>
            </div>
          )}

          {unusedCount > 0 && (
            <div className="flex items-center justify-between p-3 bg-destructive/5 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-destructive/10 flex items-center justify-center">
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                </div>
                <div>
                  <p className="font-medium">Unused</p>
                  <p className="text-xs text-muted-foreground">Not used at all</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold text-destructive">{unusedCount} tools</p>
                <Badge variant="destructive" className="text-xs">
                  Cancel recommended
                </Badge>
              </div>
            </div>
          )}
        </div>

        <p className="text-xs text-muted-foreground text-center">
          Mark tools as low usage or unused in the Subscriptions page to track potential savings.
        </p>
      </CardContent>
    </Card>
  );
}