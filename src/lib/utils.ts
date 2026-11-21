import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency: string = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function getDaysUntil(date: Date | string): number {
  const target = new Date(date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffTime = target.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export function getMonthlyAmount(amount: number, billingCycle: "monthly" | "yearly"): number {
  return billingCycle === "monthly" ? amount : amount / 12;
}

export function getAlertLevel(renewalDate: Date | string): "overdue" | "today" | "7_days" | "30_days" | "none" {
  const days = getDaysUntil(renewalDate);
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  if (days <= 7) return "7_days";
  if (days <= 30) return "30_days";
  return "none";
}

export function getAlertLabel(level: string): string {
  switch (level) {
    case "overdue":
      return "Overdue";
    case "today":
      return "Today";
    case "7_days":
      return "7 days";
    case "30_days":
      return "30 days";
    default:
      return "";
  }
}

export function getAlertColor(level: string): string {
  switch (level) {
    case "overdue":
      return "text-destructive";
    case "today":
      return "text-destructive";
    case "7_days":
      return "text-warning";
    case "30_days":
      return "text-muted-foreground";
    default:
      return "text-muted-foreground";
  }
}