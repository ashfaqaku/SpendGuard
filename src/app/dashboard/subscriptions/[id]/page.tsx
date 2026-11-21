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

  const { data: userData } = await supabase
    .from("users")
    .select("company_id, role")
    .eq("id", user.id)
    .single();

  if (!userData?.company_id) {
    redirect("/onboarding");
  }

  // Fetch subscription
  const { data: subscription, error } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("id", id)
    .eq("company_id", userData.company_id)
    .single();

  if (error || !subscription) {
    notFound();
  }

  const canEdit = userData.role === "owner" || userData.role === "admin";

  return <SubscriptionDetailClient subscription={subscription} canEdit={canEdit} userId={user.id} />;
}