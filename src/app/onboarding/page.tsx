"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Loader2, Building2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();

  const [companyName, setCompanyName] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const checkExistingCompany = async () => {
      const { data: existingCompanyId } = await supabase.rpc(
        "get_my_company_id"
      );

      if (existingCompanyId) {
        router.push("/dashboard");
      }
    };

    checkExistingCompany();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) return;
    setIsLoading(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        toast({ title: "Error", description: "Please sign in first", variant: "destructive" });
        router.push("/login");
        return;
      }

      // Recheck: do not create a duplicate company if one already exists
      const { data: existingCompanyId } = await supabase.rpc(
        "get_my_company_id"
      );

      if (existingCompanyId) {
        toast({
          title: "Already onboarded",
          description: "You already have a company workspace.",
          variant: "destructive",
        });
        router.push("/dashboard");
        return;
      }

      // Use the RPC function for atomic company creation
      const { data: companyId, error: rpcError } = await supabase.rpc(
        "signup_create_company",
        {
          p_user_id: user.id,
          p_company_name: companyName.trim(),
        }
      );

      if (rpcError) throw rpcError;

      // Update profile with full_name (company_id is set by the RPC)
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          full_name: user.user_metadata?.full_name || "",
        })
        .eq("id", user.id);

      if (profileError) throw profileError;

      toast({ title: "Success!", description: "Company created successfully" });
      router.push("/dashboard");
      router.refresh();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to create company";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/50 px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <Shield className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl">Set up your company</CardTitle>
          <CardDescription>
            Create your company workspace to start tracking subscriptions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="companyName">Company Name</Label>
              <div className="relative">
                <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="companyName"
                  placeholder="Acme Inc"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="pl-10"
                  required
                  disabled={isLoading}
                  autoFocus
                />
              </div>
            </div>
            <Button type="submit" className="w-full" loading={isLoading}>
              Create Company
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4">
          <p className="text-center text-sm text-muted-foreground">
            By continuing, you agree to our{" "}
            <a href="#" className="text-primary hover:underline">Terms of Service</a>
            {" "}and{" "}
            <a href="#" className="text-primary hover:underline">Privacy Policy</a>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}