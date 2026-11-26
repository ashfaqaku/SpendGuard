"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";

interface AcceptInvitationResult {
  success: boolean;
  error?: string;
  companyId?: string;
  role?: string;
  email?: string;
}

/**
 * Accept a team invitation.
 * Validates the token, inserts into team_members, and marks the invitation as accepted.
 */
export async function acceptInvitation(token: string): Promise<AcceptInvitationResult> {
  console.error("[ACCEPT_INVITE] function_started", { token: token ? token.substring(0, 8) + "..." : "none" });

  if (!token) {
    console.error("[ACCEPT_INVITE] error: no token provided");
    return { success: false, error: "Invitation token is required." };
  }

  const supabase = createServerSupabaseClient();

  // 1. Auth check - user must be signed in to accept
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  console.error("[ACCEPT_INVITE] auth_check", { authError, hasUser: !!user, userEmail: user?.email });

  if (authError || !user) {
    return { success: false, error: "Authentication required. Please sign in to accept the invitation." };
  }

  // 2. Find the invitation
  const { data: invitation, error: fetchError } = await supabase
    .from("invitations")
    .select("*")
    .eq("token", token)
    .single();

  console.error("[ACCEPT_INVITE] invitation_fetch", { fetchError, found: !!invitation, invitationId: invitation?.id, accepted_at: invitation?.accepted_at });

  if (fetchError || !invitation) {
    return { success: false, error: "Invalid invitation token." };
  }

  // 3. Check if already accepted
  if (invitation.accepted_at) {
    console.error("[ACCEPT_INVITE] error: already accepted", { accepted_at: invitation.accepted_at });
    return { success: false, error: "This invitation has already been accepted." };
  }

  // 4. Check if expired
  const now = new Date().toISOString();
  console.error("[ACCEPT_INVITE] expiry_check", { now, expires_at: invitation.expires_at, isExpired: invitation.expires_at < now });
  if (invitation.expires_at < now) {
    return { success: false, error: "This invitation has expired." };
  }

  // 5. Check if email matches the signed-in user
  console.error("[ACCEPT_INVITE] email_match_check", { invitation_email: invitation.email, user_email: user.email, match: invitation.email === user.email });
  if (invitation.email !== user.email) {
    return {
      success: false,
      error: `This invitation was sent to ${invitation.email}, but you are signed in as ${user.email || "an account without email"}.`,
    };
  }

  // 6. Insert into team_members (ignore duplicate key if already a member)
  console.error("[ACCEPT_INVITE] inserting_team_member", {
    company_id: invitation.company_id,
    user_id: user.id,
    email: invitation.email,
    role: invitation.role,
    invited_by: invitation.invited_by,
  });

  const { error: insertError } = await supabase.from("team_members").insert({
    company_id: invitation.company_id,
    user_id: user.id,
    email: invitation.email,
    role: invitation.role,
    invited_by: invitation.invited_by,
    accepted_at: now,
    status: "accepted",
  });

  if (insertError) {
    // Duplicate key means user is already a team member — not an error
    if (insertError.code === "23505") {
      console.error("[ACCEPT_INVITE] duplicate_key_ignored", { user_id: user.id });
    } else {
      console.error("[ACCEPT_INVITE] insert_result", { insertError });
      return { success: false, error: "Failed to add you to the team. Please try again." };
    }
  } else {
    console.error("[ACCEPT_INVITE] insert_result", { insertError });
  }

  // 7. Mark invitation as accepted
  console.error("[ACCEPT_INVITE] marking_invitation_accepted", { invitation_id: invitation.id, accepted_at: now });
  await supabase
    .from("invitations")
    .update({ accepted_at: now })
    .eq("id", invitation.id);

  console.error("[ACCEPT_INVITE] success", { companyId: invitation.company_id, role: invitation.role, email: invitation.email });

  return {
    success: true,
    companyId: invitation.company_id,
    role: invitation.role,
    email: invitation.email,
  };
}
