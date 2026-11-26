"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { acceptInvitation } from "@/app/actions/accept-invitation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, AlertCircle, Mail, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export default function AcceptInvitationPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") || "";

  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("No invitation token provided.");
      return;
    }

    const accept = async () => {
      setStatus("loading");
      try {
        const result = await acceptInvitation(token);
        if (!result.success) {
          setStatus("error");
          setMessage(result.error || "Failed to accept invitation.");
          return;
        }

        setStatus("success");
        toast({
          title: "Success!",
          description: `You've joined ${result.companyId} as ${result.role}.`,
        });

        setTimeout(() => {
          router.push("/dashboard/team");
        }, 1500);
      } catch (error: unknown) {
        setStatus("error");
        setMessage(error instanceof Error ? error.message : "Failed to accept invitation.");
      }
    };

    accept();
  }, [token, router]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        {status === "loading" && (
          <CardContent className="py-12 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
            <p className="text-muted-foreground">Accepting invitation...</p>
          </CardContent>
        )}
        {status === "success" && (
          <CardContent className="py-12 text-center">
            <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
            <CardTitle>Welcome to the team!</CardTitle>
            <CardDescription>{message || "Invitation accepted successfully."}</CardDescription>
            <Button
              className="mt-4"
              onClick={() => router.push("/dashboard/team")}
            >
              Go to Team
            </Button>
          </CardContent>
        )}
        {status === "error" && (
          <CardContent className="py-12 text-center">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
            <CardTitle>Invitation Failed</CardTitle>
            <CardDescription>{message}</CardDescription>
            <div className="mt-6 flex justify-center">
              <Button variant="outline" asChild>
                <Link href="/login">Sign In</Link>
              </Button>
            </div>
          </CardContent>
        )}
        {status === "idle" && token && (
          <CardContent className="py-12 text-center">
            <Mail className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <CardTitle>Accepting Invitation</CardTitle>
            <CardDescription>Please wait while we process your invitation...</CardDescription>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
