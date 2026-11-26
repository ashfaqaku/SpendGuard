import { createServerSupabaseClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { DashboardStats } from "./components/stats";
import { UpcomingRenewals } from "./components/upcoming-renewals";
import { WasteSummary } from "./components/waste-summary";
import { RecentSubscriptions } from "./components/recent-subscriptions";

export default async function DashboardPage() {
  const supabase = createServerSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    redirect("/login?redirectTo=/dashboard");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/dashboard");
  }

  // Get user's company_id via SECURITY DEFINER function (bypasses RLS)
  const { data: rpcCompanyId, error: rpcError } = await supabase.rpc(
    "get_my_company_id"
  );

  if (rpcError) {
    console.error("Failed to load company_id:", rpcError.message);
    redirect("/onboarding");
  }

  if (!rpcCompanyId) {
    redirect("/onboarding");
  }

  const companyId = rpcCompanyId;

  // Fetch dashboard data in parallel
  const [
    { data: spendData },
    { data: renewals },
    { data: wasteData },
    { data: recentSubs },
  ] = await Promise.all([
    supabase.from("company_monthly_spend").select("*").eq("company_id", companyId).single(),
    supabase.from("upcoming_renewals").select("*").eq("company_id", companyId).limit(5),
    supabase
      .from("subscriptions")
      .select("waste_status, amount, billing_cycle")
      .eq("company_id", companyId)
      .eq("is_active", true),
    supabase
      .from("subscriptions")
      .select("*")
      .eq("company_id", companyId)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const totalMonthlySpend = spendData?.total_monthly_spend || 0;
  const activeToolsCount = spendData?.active_tools_count || 0;
  const estimatedMonthlyWaste = spendData?.estimated_monthly_waste || 0;
  const wastedToolsCount = spendData?.wasted_tools_count || 0;

  const lowUsageCount = wasteData?.filter((s) => s.waste_status === "low_usage").length || 0;
  const unusedCount = wasteData?.filter((s) => s.waste_status === "unused").length || 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Overview of your SaaS subscriptions and spending
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      <DashboardStats
        totalMonthlySpend={totalMonthlySpend}
        activeToolsCount={activeToolsCount}
        estimatedMonthlyWaste={estimatedMonthlyWaste}
        wastedToolsCount={wastedToolsCount}
      />

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {/* Upcoming Renewals */}
        <div className="lg:col-span-2 xl:col-span-2">
          <UpcomingRenewals renewals={renewals || []} />
        </div>

        {/* Waste Summary */}
        <div>
          <WasteSummary
            lowUsageCount={lowUsageCount}
            unusedCount={unusedCount}
            estimatedMonthlyWaste={estimatedMonthlyWaste}
          />
        </div>

        {/* Recent Subscriptions */}
        <div className="lg:col-span-2 xl:col-span-3">
          <RecentSubscriptions subscriptions={recentSubs || []} />
        </div>
      </div>
    </div>
  );
}