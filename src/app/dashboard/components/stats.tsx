"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, CreditCard, AlertTriangle, DollarSign } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface StatsProps {
  totalMonthlySpend: number;
  activeToolsCount: number;
  estimatedMonthlyWaste: number;
  wastedToolsCount: number;
}

const statCards = [
  {
    name: "Total Monthly Spend",
    value: 0,
    icon: DollarSign,
    color: "text-primary",
    bgColor: "bg-primary/10",
    format: "currency",
  },
  {
    name: "Active Tools",
    value: 0,
    icon: CreditCard,
    color: "text-blue-600",
    bgColor: "bg-blue-100 dark:bg-blue-900/30",
    format: "number",
  },
  {
    name: "Est. Monthly Waste",
    value: 0,
    icon: AlertTriangle,
    color: "text-destructive",
    bgColor: "bg-destructive/10",
    format: "currency",
  },
  {
    name: "Wasted Tools",
    value: 0,
    icon: TrendingUp,
    color: "text-warning",
    bgColor: "bg-yellow-100 dark:bg-yellow-900/30",
    format: "number",
  },
];

export function DashboardStats({
  totalMonthlySpend,
  activeToolsCount,
  estimatedMonthlyWaste,
  wastedToolsCount,
}: StatsProps) {
  const stats = [
    { ...statCards[0], value: totalMonthlySpend },
    { ...statCards[1], value: activeToolsCount },
    { ...statCards[2], value: estimatedMonthlyWaste },
    { ...statCards[3], value: wastedToolsCount },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat, index) => (
        <Card key={index} className="transition-shadow hover:shadow-md">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {stat.name}
            </CardTitle>
            <div className={stat.bgColor + " p-3 rounded-lg"}>
              <stat.icon className={cn("h-5 w-5", stat.color)} />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stat.format === "currency"
                ? formatCurrency(stat.value)
                : stat.value.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {stat.name === "Total Monthly Spend" && "Across all active subscriptions"}
              {stat.name === "Active Tools" && "Currently tracked subscriptions"}
              {stat.name === "Est. Monthly Waste" && "Potential savings from unused tools"}
              {stat.name === "Wasted Tools" && "Marked as low usage or unused"}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}