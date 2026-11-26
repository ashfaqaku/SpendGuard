import { createServerSupabaseClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { SubscriptionDetailClient } from "./SubscriptionDetailClient";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function SubscriptionDetailPage({ params }: PageProps) {
  const { id } = await params;
  const supabase = createServerSupabaseClient();

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    redirect("/login?redirectTo=/dashboard/subscriptions/" + id);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/dashboard/subscriptions/" + id);
  }

  const { data: profileData } = await supabase
    .from("profiles")
    .select("company_id, role")
    .eq("id", user.id)
    .single();

  if (!profileData?.company_id) {
    redirect("/onboarding");
  }

  const companyId = profileData.company_id;
  const userRole = profileData.role;

  // Fetch subscription
  const { data: subscription, error } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("id", id)
    .eq("company_id", companyId)
    .single();

  if (error || !subscription) {
    notFound();
  }

  const canEdit = userRole === "owner" || userRole === "admin";

  return <SubscriptionDetailClient subscription={subscription} canEdit={canEdit} userId={user.id} />;
}