import { createServerSupabaseClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { DashboardShell } from "./shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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

  let companyId: string | null = rpcCompanyId ?? null;

  // Fallback: direct authenticated query against profiles if RPC returns null
  if (!companyId) {
    const { data: profileData } = await supabase
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .single();

    if (profileData?.company_id) {
      companyId = profileData.company_id;
    }
  }

  if (!companyId) {
    redirect("/onboarding");
  }

  // Get user's role from team_members (role lives there, not in profiles)
  const { data: memberData } = await supabase
    .from("team_members")
    .select("role")
    .eq("company_id", companyId)
    .eq("user_id", user.id)
    .single();

  return (
    <DashboardShell
      user={{ email: user.email ?? "", user_metadata: user.user_metadata }}
      userRole={memberData?.role ?? "member"}
    >
      {children}
    </DashboardShell>
  );
}