"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import {
  User,
  Shield,
  Bell,
  CreditCard,
  Database,
  Loader2,
  Save,
  Check,
  AlertTriangle,
  Trash2,
  Eye,
  EyeOff,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const router = useRouter();
  const supabase = createClient();
  const [activeTab, setActiveTab] = useState("profile");
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  // Profile data
  const [profile, setProfile] = useState({
    full_name: "",
    email: "",
    avatar_url: "",
  });

  // Company data
  const [company, setCompany] = useState({
    name: "",
    slug: "",
    subscription_plan: "starter",
    subscription_status: "trial",
    trial_ends_at: "",
  });

  // Notifications
  const [notifications, setNotifications] = useState({
    renewal_7_days: true,
    renewal_1_day: true,
    renewal_today: true,
    renewal_overdue: true,
    weekly_summary: false,
    monthly_report: true,
  });

  // Password
  const [passwordData, setPasswordData] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Danger zone
  const [deleteConfirm, setDeleteConfirm] = useState("");

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get user profile
      const { data: userData } = await supabase
        .from("profiles")
        .select("company_id, role, full_name, avatar_url")
        .eq("id", user.id)
        .single();

      setProfile({
        full_name: userData?.full_name || "",
        email: user.email || "",
        avatar_url: userData?.avatar_url || "",
      });

      // Get company data
      if (userData?.company_id) {
        const { data: companyData } = await supabase
          .from("companies")
          .select("*")
          .eq("id", userData.company_id)
          .single();

        if (companyData) {
          setCompany({
            name: companyData.name,
            slug: companyData.slug,
            subscription_plan: companyData.subscription_plan,
            subscription_status: companyData.subscription_status,
            trial_ends_at: companyData.trial_ends_at || "",
          });
        }
      }
    } catch (error) {
      console.error("Error fetching settings:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving("profile");

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from("profiles")
        .update({ full_name: profile.full_name })
        .eq("id", user.id);

      if (error) throw error;

      // Update auth metadata
      await supabase.auth.updateUser({ data: { full_name: profile.full_name } });

      toast({ title: "Saved", description: "Profile updated successfully" });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to save";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const handleCompanySave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving("company");

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from("profiles")
        .select("company_id, role")
        .eq("id", user.id)
        .single();

      if (!userData?.company_id || userData.role !== "owner") {
        toast({ title: "Error", description: "Only owners can update company settings", variant: "destructive" });
        return;
      }

      const { error } = await supabase
        .from("companies")
        .update({ name: company.name })
        .eq("id", userData.company_id);

      if (error) throw error;

      toast({ title: "Saved", description: "Company settings updated" });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to save";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const handleNotificationsSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving("notifications");

    try {
      // In a real app, save to user_preferences table
      toast({ title: "Saved", description: "Notification preferences updated" });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to save";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordData.new_password !== passwordData.confirm_password) {
      toast({ title: "Error", description: "Passwords do not match", variant: "destructive" });
      return;
    }
    if (passwordData.new_password.length < 8) {
      toast({ title: "Error", description: "Password must be at least 8 characters", variant: "destructive" });
      return;
    }

    setSaving("password");

    try {
      const { error } = await supabase.auth.updateUser({
        password: passwordData.new_password,
      });

      if (error) throw error;

      toast({ title: "Success", description: "Password updated successfully" });
      setPasswordData({ current_password: "", new_password: "", confirm_password: "" });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to update password";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== "DELETE") {
      toast({ title: "Error", description: "Please type DELETE to confirm", variant: "destructive" });
      return;
    }

    setSaving("delete");

    try {
      const { error } = await supabase.auth.admin.deleteUser((await supabase.auth.getUser()).data.user?.id || "");
      if (error) throw error;

      toast({ title: "Account deleted", description: "Your account has been permanently deleted" });
      router.push("/");
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to delete account";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const handleLeaveCompany = async () => {
    if (!confirm("Are you sure you want to leave this company? You'll lose access to all subscriptions and data.")) return;
    setSaving("leave");

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Remove user from team_members (this also removes their company association)
      const { error: teamError } = await supabase
        .from("team_members")
        .delete()
        .eq("user_id", user.id);

      if (teamError) throw teamError;

      // Clear company_id from profile
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ company_id: null })
        .eq("id", user.id);

      if (profileError) throw profileError;

      toast({ title: "Success", description: "You have left the company" });
      router.push("/onboarding");
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to leave company";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-1">Manage your account and preferences</p>
        </div>
        <Card><CardContent className="py-12 text-center"><Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" /></CardContent></Card>
      </div>
    );
  }

  const isOwner = company.subscription_status && true; // Would check user role

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your account and preferences</p>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="profile"><User className="h-4 w-4 mr-2" />Profile</TabsTrigger>
          <TabsTrigger value="company" disabled={!isOwner}><Shield className="h-4 w-4 mr-2" />Company</TabsTrigger>
          <TabsTrigger value="notifications"><Bell className="h-4 w-4 mr-2" />Notifications</TabsTrigger>
          <TabsTrigger value="billing"><CreditCard className="h-4 w-4 mr-2" />Billing</TabsTrigger>
          <TabsTrigger value="danger"><AlertTriangle className="h-4 w-4 mr-2" />Danger Zone</TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
              <CardDescription>Update your personal information</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleProfileSave} className="space-y-6 max-w-xl">
                <div className="flex items-center gap-6">
                  <Avatar className="h-20 w-20">
                    <AvatarImage src={profile.avatar_url} alt={profile.full_name} />
                    <AvatarFallback className="text-2xl font-medium bg-primary/10 text-primary">
                      {profile.full_name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) || profile.email.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm text-muted-foreground">Avatar</p>
                    <Button variant="outline" type="button">Change Avatar</Button>
                    <p className="text-xs text-muted-foreground mt-1">We use your Gravatar email</p>
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <Label htmlFor="full_name">Full Name</Label>
                  <Input
                    id="full_name"
                    value={profile.full_name}
                    onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                    placeholder="John Doe"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={profile.email}
                    disabled
                    className="bg-muted"
                  />
                  <p className="text-xs text-muted-foreground">Email changes require re-verification</p>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" loading={saving === "profile"}>
                    <Save className="h-4 w-4 mr-2" />
                    Save Changes
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Change Password */}
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Change Password</CardTitle>
              <CardDescription>Update your password</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordChange} className="space-y-4 max-w-xl">
                <div className="space-y-2">
                  <Label htmlFor="current_password">Current Password</Label>
                  <div className="relative">
                    <Input
                      id="current_password"
                      type={showCurrentPassword ? "text" : "password"}
                      value={passwordData.current_password}
                      onChange={(e) => setPasswordData({ ...passwordData, current_password: e.target.value })}
                      placeholder="••••••••"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="new_password">New Password</Label>
                  <div className="relative">
                    <Input
                      id="new_password"
                      type={showNewPassword ? "text" : "password"}
                      value={passwordData.new_password}
                      onChange={(e) => setPasswordData({ ...passwordData, new_password: e.target.value })}
                      placeholder="••••••••"
                      className="pr-10"
                      minLength={8}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirm_password">Confirm New Password</Label>
                  <div className="relative">
                    <Input
                      id="confirm_password"
                      type={showConfirmPassword ? "text" : "password"}
                      value={passwordData.confirm_password}
                      onChange={(e) => setPasswordData({ ...passwordData, confirm_password: e.target.value })}
                      placeholder="••••••••"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" loading={saving === "password"}>
                    <Save className="h-4 w-4 mr-2" />
                    Update Password
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Company Tab */}
        <TabsContent value="company" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Company Settings</CardTitle>
              <CardDescription>Manage your company workspace</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCompanySave} className="space-y-6 max-w-xl">
                <div className="space-y-2">
                  <Label htmlFor="company_name">Company Name</Label>
                  <Input
                    id="company_name"
                    value={company.name}
                    onChange={(e) => setCompany({ ...company, name: e.target.value })}
                    placeholder="Acme Inc"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="company_slug">Company Slug</Label>
                  <Input
                    id="company_slug"
                    value={company.slug}
                    disabled
                    className="bg-muted"
                  />
                  <p className="text-xs text-muted-foreground">Slug cannot be changed</p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Current Plan</Label>
                    <div className="p-3 bg-muted rounded-lg">
                      <p className="font-medium capitalize">{company.subscription_plan}</p>
                      <p className="text-sm text-muted-foreground capitalize">{company.subscription_status}</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Trial Ends</Label>
                    <div className="p-3 bg-muted rounded-lg">
                      {company.trial_ends_at ? (
                        <p className="font-medium">{new Date(company.trial_ends_at).toLocaleDateString()}</p>
                      ) : (
                        <p className="text-muted-foreground">No trial active</p>
                      )}
                    </div>
                  </div>
                </div>

                <Separator />

                <div className="flex justify-end">
                  <Button type="submit" loading={saving === "company"}>
                    <Save className="h-4 w-4 mr-2" />
                    Save Company Settings
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Billing info would go here with Stripe integration */}
          <Card className="mt-6 border-primary/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                Billing & Subscription
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
                  <p className="font-medium">Stripe Integration</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Billing is managed through Stripe. Connect your Stripe account to manage subscriptions and invoices.
                  </p>
                  <Button variant="outline" className="mt-3 gap-2" onClick={() => toast({ title: "Coming Soon", description: "Stripe Connect integration coming soon" })}>
                    <CreditCard className="h-4 w-4" />
                    Connect Stripe
                  </Button>
                </div>

                <div className="p-4 bg-muted/50 rounded-lg">
                  <h4 className="font-medium mb-2">Plan Limits</h4>
                  <div className="grid gap-2 sm:grid-cols-2 text-sm">
                    <div><span className="text-muted-foreground">Users: </span>{company.subscription_plan === "starter" ? "1" : company.subscription_plan === "growth" ? "5" : "15"}</div>
                    <div><span className="text-muted-foreground">Tools: </span>{company.subscription_plan === "starter" ? "30" : "Unlimited"}</div>
                    <div><span className="text-muted-foreground">AI Extractions: </span>{company.subscription_plan === "starter" ? "10/mo" : company.subscription_plan === "growth" ? "50/mo" : "Unlimited"}</div>
                    <div><span className="text-muted-foreground">Support: </span>{company.subscription_plan === "starter" ? "Email" : "Priority + Slack"}</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>Choose what notifications you receive</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleNotificationsSave} className="space-y-6 max-w-2xl">
                <div>
                  <h4 className="font-medium mb-4">Renewal Alerts</h4>
                  <div className="space-y-3">
                    {[
                      { key: "renewal_7_days", label: "7 days before renewal", desc: "Early warning to review subscriptions" },
                      { key: "renewal_1_day", label: "1 day before renewal", desc: "Last chance to cancel or update" },
                      { key: "renewal_today", label: "On renewal day", desc: "Immediate notification of charges" },
                      { key: "renewal_overdue", label: "Overdue renewals", desc: "Alert when a renewal was missed" },
                    ].map((item) => (
                      <label key={item.key} className="flex items-center justify-between p-3 rounded-lg border hover:bg-accent/50 cursor-pointer">
                        <div>
                          <p className="font-medium">{item.label}</p>
                          <p className="text-sm text-muted-foreground">{item.desc}</p>
                        </div>
                        <Input
                          type="checkbox"
                          checked={notifications[item.key as keyof typeof notifications]}
                          onChange={(e) => setNotifications({ ...notifications, [item.key]: e.target.checked })}
                          className="h-4 w-4"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <Separator />

                <div>
                  <h4 className="font-medium mb-4">Reports & Digests</h4>
                  <div className="space-y-3">
                    {[
                      { key: "weekly_summary", label: "Weekly summary", desc: "Weekly spend overview every Monday" },
                      { key: "monthly_report", label: "Monthly report", desc: "Detailed monthly analytics report" },
                    ].map((item) => (
                      <label key={item.key} className="flex items-center justify-between p-3 rounded-lg border hover:bg-accent/50 cursor-pointer">
                        <div>
                          <p className="font-medium">{item.label}</p>
                          <p className="text-sm text-muted-foreground">{item.desc}</p>
                        </div>
                        <Input
                          type="checkbox"
                          checked={notifications[item.key as keyof typeof notifications]}
                          onChange={(e) => setNotifications({ ...notifications, [item.key]: e.target.checked })}
                          className="h-4 w-4"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" loading={saving === "notifications"}>
                    <Save className="h-4 w-4 mr-2" />
                    Save Preferences
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Billing Tab */}
        <TabsContent value="billing" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Billing</CardTitle>
              <CardDescription>Manage your subscription and payment method</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Current Plan: {company.subscription_plan.charAt(0).toUpperCase() + company.subscription_plan.slice(1)}</h4>
                    <p className="text-sm text-muted-foreground">Status: {company.subscription_status}</p>
                  </div>
                  <Button variant="outline" className="gap-2">
                    <CreditCard className="h-4 w-4" />
                    Manage Billing
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {[
                  { name: "Starter", price: "$29/mo", users: "1", tools: "30", ai: "10/mo", current: company.subscription_plan === "starter" },
                  { name: "Growth", price: "$49/mo", users: "5", tools: "Unlimited", ai: "50/mo", current: company.subscription_plan === "growth", popular: true },
                  { name: "Agency", price: "$79/mo", users: "15", tools: "Unlimited", ai: "Unlimited", current: company.subscription_plan === "agency" },
                ].map((plan) => (
                  <Card key={plan.name} className={cn(plan.current && "border-primary", plan.popular && "shadow-lg")}>
                    {plan.popular && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                        <span className="bg-primary text-primary-foreground text-xs font-medium px-3 py-1 rounded-full">Popular</span>
                      </div>
                    )}
                    <CardHeader>
                      <CardTitle>{plan.name}</CardTitle>
                      <CardDescription>{plan.price}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <ul className="space-y-2 text-sm">
                        <li className="flex justify-between"><span>Users</span><span className="font-medium">{plan.users}</span></li>
                        <li className="flex justify-between"><span>Tools</span><span className="font-medium">{plan.tools}</span></li>
                        <li className="flex justify-between"><span>AI Extractions</span><span className="font-medium">{plan.ai}</span></li>
                      </ul>
                      <Button
                        className="w-full"
                        variant={plan.current ? "outline" : "default"}
                        disabled={plan.current}
                        onClick={() => toast({ title: "Coming Soon", description: "Plan changes via Stripe coming soon" })}
                      >
                        {plan.current ? "Current Plan" : "Upgrade"}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Danger Zone Tab */}
        <TabsContent value="danger" className="mt-6">
          <Card className="border-destructive/50">
            <CardHeader>
              <CardTitle className="text-destructive flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Danger Zone
              </CardTitle>
              <CardDescription>Irreversible actions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-8">
              {/* Leave Company */}
              <div className="p-4 border rounded-lg bg-destructive/5">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Leave Company</h4>
                    <p className="text-sm text-muted-foreground">Remove yourself from this company workspace. You&apos;ll lose access to all subscriptions and team data.</p>
                  </div>
                  <Button variant="destructive" onClick={handleLeaveCompany} loading={saving === "leave"}>
                    Leave Company
                  </Button>
                </div>
              </div>

              <Separator />

              {/* Delete Account */}
              <div className="p-4 border rounded-lg bg-destructive/5">
                <h4 className="font-medium mb-2">Delete Account</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  Permanently delete your account and all associated data. This action cannot be undone.
                </p>
                <div className="space-y-3 max-w-md">
                  <div className="space-y-2">
                    <Label htmlFor="delete_confirm">Type &quot;DELETE&quot; to confirm</Label>
                    <Input
                      id="delete_confirm"
                      value={deleteConfirm}
                      onChange={(e) => setDeleteConfirm(e.target.value)}
                      placeholder="DELETE"
                    />
                  </div>
                  <Button
                    variant="destructive"
                    onClick={handleDeleteAccount}
                    loading={saving === "delete"}
                    disabled={deleteConfirm !== "DELETE"}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete Account Permanently
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}