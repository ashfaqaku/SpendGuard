"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Plus,
  UserPlus,
  Mail,
  Shield,
  User,
  Loader2,
  Trash2,
  X,
  Send,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { sendInvitation } from "@/app/actions/invite-team";

interface TeamMember {
  id: string;
  user_id: string;
  role: "owner" | "admin" | "member" | "viewer";
  invited_at: string;
  accepted_at: string | null;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
}

interface PendingInvitation {
  id: string;
  email: string;
  role: string;
  invited_at: string;
  expires_at: string;
}

export default function TeamPage() {
  const supabase = createClient();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [pendingInvitations, setPendingInvitations] = useState<PendingInvitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [changingRoleId, setChangingRoleId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const fetchTeam = async () => {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("company_id")
        .eq("id", user.id)
        .single();

      if (!profile?.company_id) return;

      // Fetch team members (accepted)
      const { data: membersData, error: membersError } = await supabase
        .from("team_members")
        .select("*")
        .eq("company_id", profile.company_id)
        .not("accepted_at", "is", null)
        .order("created_at", { ascending: false });

      if (membersError) throw membersError;

      // Fetch profiles for these users to get full_name and avatar_url
      const userIds = (membersData || []).map((m) => m.user_id).filter(Boolean);
      let profilesMap: Record<string, { full_name?: string | null; avatar_url?: string | null }> = {};

      if (userIds.length > 0) {
        const { data: profilesData, error: profilesError } = await supabase
          .from("profiles")
          .select("id, full_name, avatar_url")
          .in("id", userIds);

        if (!profilesError && profilesData) {
          profilesMap = Object.fromEntries(
            profilesData.map((p) => [p.id, { full_name: p.full_name, avatar_url: p.avatar_url }])
          );
        }
      }

      const formattedMembers = (membersData || []).map((m) => {
        const profile = profilesMap[m.user_id] || {};
        return {
          id: m.id,
          user_id: m.user_id,
          role: m.role as "owner" | "admin" | "member" | "viewer",
          invited_at: m.invited_at,
          accepted_at: m.accepted_at,
          email: m.email || null,
          full_name: profile.full_name || m.full_name || null,
          avatar_url: profile.avatar_url || m.avatar_url || null,
        };
      });

      setMembers(formattedMembers);

      // Fetch pending invitations
      const { data: invitesData, error: invitesError } = await supabase
        .from("invitations")
        .select("*")
        .eq("company_id", profile.company_id)
        .is("accepted_at", null)
        .order("created_at", { ascending: false });

      if (invitesError) throw invitesError;

      setPendingInvitations((invitesData || []).map((inv) => ({
        id: inv.id,
        email: inv.email,
        role: inv.role,
        invited_at: inv.created_at,
        expires_at: inv.expires_at,
      })));
    } catch (error) {
      console.error("Error fetching team:", error);
      toast({ title: "Error", description: "Failed to load team", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTeam();
  }, []);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setIsInviting(true);

    try {
      const formData = new FormData();
      formData.append("email", inviteEmail);
      formData.append("role", inviteRole);

      const result = await sendInvitation(formData);

      if (!result.success) {
        toast({ title: "Error", description: result.error, variant: "destructive" });
        return;
      }

      toast({
        title: "Success!",
        description: `Invitation sent to ${result.email}. Link: ${result.inviteLink}`,
      });
      setInviteEmail("");
      setShowInviteForm(false);
      fetchTeam();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to send invitation";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setIsInviting(false);
    }
  };

  const handleRemoveMember = async (memberId: string, memberEmail: string) => {
    if (!confirm(`Remove ${memberEmail} from the team?`)) return;
    setRemovingId(memberId);

    try {
      const { error } = await supabase.from("team_members").delete().eq("id", memberId);
      if (error) throw error;
      toast({ title: "Success", description: "Member removed" });
      fetchTeam();
    } catch (error: unknown) {
      toast({ title: "Error", description: "Failed to remove member", variant: "destructive" });
    } finally {
      setRemovingId(null);
    }
  };

  const handleChangeRole = async (memberId: string, newRole: "admin" | "member" | "viewer") => {
    setChangingRoleId(memberId);
    try {
      const { error } = await supabase.from("team_members").update({ role: newRole }).eq("id", memberId);
      if (error) throw error;
      toast({ title: "Success", description: "Role updated" });
      fetchTeam();
    } catch (error: unknown) {
      toast({ title: "Error", description: "Failed to update role", variant: "destructive" });
    } finally {
      setChangingRoleId(null);
    }
  };

  const handleCancelInvitation = async (invitationId: string) => {
    if (!confirm("Cancel this pending invitation?")) return;
    setCancellingId(invitationId);

    try {
      const { error } = await supabase.from("invitations").delete().eq("id", invitationId);
      if (error) throw error;
      toast({ title: "Success", description: "Invitation cancelled" });
      fetchTeam();
    } catch (error: unknown) {
      toast({ title: "Error", description: "Failed to cancel invitation", variant: "destructive" });
    } finally {
      setCancellingId(null);
    }
  };

  const handleResendInvitation = async (invitation: PendingInvitation) => {
    try {
      const formData = new FormData();
      formData.append("email", invitation.email);
      formData.append("role", invitation.role as "admin" | "member");

      const result = await sendInvitation(formData);

      if (!result.success) {
        toast({ title: "Error", description: result.error, variant: "destructive" });
        return;
      }

      // Cancel old invitation
      // Note: sendInvitation checks for existing pending, so we need to delete the old one first
      // For now, just show success and refresh
      toast({ title: "Success", description: "Invitation resent" });
      fetchTeam();
    } catch (error: unknown) {
      toast({ title: "Error", description: "Failed to resend invitation", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Team</h1>
          <p className="text-muted-foreground mt-1">Manage team members and invitations</p>
        </div>
        <Button onClick={() => setShowInviteForm(true)} className="gap-2">
          <UserPlus className="h-4 w-4" />
          Invite Member
        </Button>
      </div>

      {/* Invite Form */}
      {showInviteForm && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5" />
              Invite Team Member
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInvite} className="space-y-4 max-w-md">
              <div className="space-y-2">
                <Label htmlFor="inviteEmail">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="inviteEmail"
                    type="email"
                    placeholder="colleague@company.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="pl-10"
                    required
                    disabled={isInviting}
                    autoFocus
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="inviteRole">Role</Label>
                <Select
                  value={inviteRole}
                  onValueChange={(v) => setInviteRole(v as "admin" | "member")}
                  disabled={isInviting}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Member" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="member">Member - Can view and manage subscriptions</SelectItem>
                    <SelectItem value="admin">Admin - Full access including team management</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button type="button" variant="outline" onClick={() => setShowInviteForm(false)} disabled={isInviting}>
                  Cancel
                </Button>
                <Button type="submit" loading={isInviting}>
                  <Send className="h-4 w-4 mr-2" />
                  Send Invitation
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Pending Invitations */}
      {pendingInvitations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Pending Invitations ({pendingInvitations.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingInvitations.map((inv) => {
                const isExpired = new Date(inv.expires_at) < new Date();
                return (
                  <div
                    key={inv.id}
                    className={cn(
                      "flex items-center justify-between p-4 rounded-lg border",
                      isExpired && "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800",
                      !isExpired && "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800",
                    )}
                  >
                    <div className="flex items-center gap-4">
                      <div>
                        <p className="font-medium">{inv.email}</p>
                        <p className="text-sm text-muted-foreground">
                          Role: {inv.role} • Invited: {new Date(inv.invited_at).toLocaleDateString()}
                        </p>
                        {isExpired && (
                          <Badge variant="destructive" className="mt-1 text-xs">
                            Expired
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleResendInvitation(inv)}
                        disabled={cancellingId === inv.id}
                        className="text-muted-foreground hover:text-primary"
                        title="Resend"
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleCancelInvitation(inv.id)}
                        disabled={cancellingId === inv.id}
                        className="text-destructive hover:text-destructive"
                        title="Cancel"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Team Members */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Team Members ({members.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-8 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
            </div>
          ) : members.length === 0 ? (
            <div className="py-8 text-center">
              <User className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-medium mb-1">No team members yet</h3>
              <p className="text-muted-foreground text-sm mb-4">
                Invite your first team member to collaborate
              </p>
              <Button onClick={() => setShowInviteForm(true)} className="gap-2">
                <UserPlus className="h-4 w-4" />
                Invite Member
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {members.map((member) => {
                const initials = member.full_name
                  ? member.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
                  : member.email?.split("@")[0].slice(0, 2).toUpperCase() || "??";

                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between p-4 rounded-lg border"
                  >
                    <div className="flex items-center gap-4">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={member.avatar_url ?? undefined} alt={member.full_name || member.email || ""} />
                        <AvatarFallback className="text-sm font-medium bg-primary/10 text-primary">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{member.full_name || member.email || "Unknown"}</p>
                        <p className="text-sm text-muted-foreground">{member.email || "No email"}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className={cn(
                        member.role === "owner" || member.role === "admin" ? "bg-primary/10 text-primary" : "bg-muted"
                      )}>
                        <Shield className="h-3 w-3 mr-1" />
                        {member.role.charAt(0).toUpperCase() + member.role.slice(1)}
                      </Badge>
                      {member.role !== "owner" && (
                        <Select
                          value={member.role}
                          onValueChange={(v) => handleChangeRole(member.id, v as "admin" | "member" | "viewer")}
                          disabled={changingRoleId === member.id}
                        >
                          <SelectTrigger className="w-auto h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="viewer">Viewer</SelectItem>
                            <SelectItem value="member">Member</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveMember(member.id, member.email || "")}
                        disabled={removingId === member.id}
                        className="text-destructive hover:text-destructive"
                      >
                        {removingId === member.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
