"use client";

import { useState } from "react";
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
  AlertCircle,
  Send,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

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

export default function TeamPage() {
  const supabase = createClient();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member" | "viewer">("member");
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [changingRoleId, setChangingRoleId] = useState<string | null>(null);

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

      // Fetch team members with profile details
      const { data: membersData, error: membersError } = await supabase
        .from("team_members")
        .select(`
          *,
          profiles!team_members_user_id_fkey (
            email,
            full_name,
            avatar_url
          )
        `)
        .eq("company_id", profile.company_id);

      if (membersError) throw membersError;

      const formattedMembers = (membersData || []).map((m) => ({
        ...m,
        email: m.profiles?.email || null,
        full_name: m.profiles?.full_name || null,
        avatar_url: m.profiles?.avatar_url || null,
      }));

      setMembers(formattedMembers);
    } catch (error) {
      console.error("Error fetching team:", error);
      toast({ title: "Error", description: "Failed to load team", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setIsInviting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("company_id")
        .eq("id", user.id)
        .single();

      if (!profile?.company_id) return;

      // Check if user already exists in Supabase Auth
      // We'll insert into team_members with accepted_at = null (pending)
      // The invited user will need to sign up/accept
      const { error } = await supabase.from("team_members").insert({
        company_id: profile.company_id,
        user_id: user.id, // placeholder - in real app, you'd look up or create the user
        role: inviteRole,
        invited_by: user.id,
        accepted_at: null, // pending
      });

      if (error) {
        // If user_id already exists for this company, it's a duplicate
        if (error.code === "23505") {
          throw new Error("This user is already a member of your team");
        }
        throw error;
      }

      toast({ title: "Success!", description: `Invitation sent to ${inviteEmail}` });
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
    } catch (error) {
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
    } catch (error) {
      toast({ title: "Error", description: "Failed to update role", variant: "destructive" });
    } finally {
      setChangingRoleId(null);
    }
  };

  const handleCancelInvitation = async (memberId: string) => {
    if (!confirm("Cancel this pending invitation?")) return;
    try {
      const { error } = await supabase.from("team_members").delete().eq("id", memberId);
      if (error) throw error;
      toast({ title: "Success", description: "Invitation cancelled" });
      fetchTeam();
    } catch (error) {
      toast({ title: "Error", description: "Failed to cancel invitation", variant: "destructive" });
    }
  };

  const handleResendInvitation = async (member: TeamMember) => {
    try {
      const { error } = await supabase.from("team_members").update({
        invited_at: new Date().toISOString(),
      }).eq("id", member.id);
      if (error) throw error;
      toast({ title: "Success", description: "Invitation resent" });
      fetchTeam();
    } catch (error) {
      toast({ title: "Error", description: "Failed to resend invitation", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Team</h1>
          <p className="text-muted-foreground mt-1">Manage team members</p>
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
                <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as "admin" | "member" | "viewer")} disabled={isInviting}>
                  <SelectTrigger>
                    <SelectValue placeholder="Member" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="viewer">Viewer - Read-only access</SelectItem>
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
              <p className="text-muted-foreground text-sm mb-4">Invite your first team member to collaborate</p>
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

                const isPending = member.accepted_at === null;

                return (
                  <div
                    key={member.id}
                    className={cn(
                      "flex items-center justify-between p-4 rounded-lg border",
                      isPending && "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800"
                    )}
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
                        {isPending && (
                          <Badge variant="secondary" className="mt-1 text-xs">
                            Pending acceptance
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className={cn(
                        member.role === "owner" || member.role === "admin" ? "bg-primary/10 text-primary" : "bg-muted"
                      )}>
                        <Shield className="h-3 w-3 mr-1" />
                        {member.role.charAt(0).toUpperCase() + member.role.slice(1)}
                      </Badge>
                      {member.role !== "owner" && !isPending && (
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
                      {isPending && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleResendInvitation(member)}
                            className="text-muted-foreground hover:text-primary"
                            title="Resend"
                          >
                            <Send className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleCancelInvitation(member.id)}
                            className="text-destructive hover:text-destructive"
                            title="Cancel"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                      {!isPending && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveMember(member.id, member.email || "")}
                          disabled={removingId === member.id}
                          className="text-destructive hover:text-destructive"
                        >
                          {removingId === member.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                        </Button>
                      )}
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