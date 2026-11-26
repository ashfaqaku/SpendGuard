"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";

interface InviteResult {
  success: boolean;
  error?: string;
  token?: string;
  email?: string;
  expiresAt?: string;
  inviteLink?: string;
}

/**
 * Send a team invitation.
 * Only owners and admins can send invitations.
 * Creates a record in the invitations table with a 7-day expiry token.
 */
export async function sendInvitation(
  formData: FormData
): Promise<InviteResult> {
  console.error("[SEND_INVITE] function_started");

  const supabase = createServerSupabaseClient();

  // 1. Auth check
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  console.error("[SEND_INVITE] auth_check", { authError, hasUser: !!user, userEmail: user?.email });

  if (authError || !user) {
    return { success: false, error: "Authentication required. Please sign in again." };
  }

  // 2. Get company ID
  const { data: companyId, error: companyError } = await supabase.rpc("get_my_company_id");
  console.error("[SEND_INVITE] company_check", { companyError, companyId });

  if (companyError || !companyId) {
    return { success: false, error: "Unable to determine your company. Please complete onboarding." };
  }

  // 3. Get caller role
  const { data: role, error: roleError } = await supabase.rpc("get_my_role");
  console.error("[SEND_INVITE] role_check", { roleError, role });

  if (roleError || !role) {
    return { success: false, error: "Unable to determine your role." };
  }

  if (role !== "owner" && role !== "admin") {
    console.error("[SEND_INVITE] error: not authorized", { role });
    return { success: false, error: "Only owners and admins can send invitations." };
  }

  // 4. Get input
  const email = formData.get("email") as string;
  const inviteRole = formData.get("role") as string;

  console.error("[SEND_INVITE] input", { email, inviteRole });

  if (!email || !inviteRole) {
    return { success: false, error: "Email and role are required." };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { success: false, error: "Please enter a valid email address." };
  }

  if (inviteRole !== "admin" && inviteRole !== "member") {
    return { success: false, error: "Role must be admin or member." };
  }

  // 5. Check for duplicate pending invitation
  const { data: existingInvite } = await supabase
    .from("invitations")
    .select("id")
    .eq("email", email)
    .eq("company_id", companyId)
    .is("accepted_at", null)
    .maybeSingle();

  console.error("[SEND_INVITE] duplicate_check", { existingInvite });

  if (existingInvite) {
    return { success: false, error: "A pending invitation already exists for this email." };
  }

  // 6. Check if user is already a team member
  const { data: existingMember } = await supabase
    .from("team_members")
    .select("id")
    .eq("email", email)
    .eq("company_id", companyId)
    .maybeSingle();

  console.error("[SEND_INVITE] existing_member_check", { existingMember });

  if (existingMember) {
    return { success: false, error: "This user is already a team member." };
  }

  // 7. Insert invitation
  console.error("[SEND_INVITE] inserting_invitation", { company_id: companyId, email, role: inviteRole, invited_by: user.id });

  const { data: invitation, error: insertError } = await supabase
    .from("invitations")
    .insert({
      company_id: companyId,
      email,
      role: inviteRole,
      invited_by: user.id,
    })
    .select("token, expires_at")
    .single();

  console.error("[SEND_INVITE] insert_result", { insertError, invitation });

  if (insertError) {
    return { success: false, error: "Failed to create invitation. Please try again." };
  }

  const inviteLink = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/auth/accept-invitation?token=${invitation.token}`;

  console.error("[SEND_INVITE] success", { inviteLink });

  return {
    success: true,
    token: invitation.token,
    email,
    expiresAt: invitation.expires_at,
    inviteLink,
  };
}
