"use client";

import { useState } from "react";
import { DashboardSidebar } from "./sidebar";
import { DashboardHeader } from "./header";

interface DashboardShellProps {
  children: React.ReactNode;
  user: {
    email: string;
    user_metadata?: { full_name?: string; avatar_url?: string };
  };
  userRole: string;
}

export function DashboardShell({ children, user, userRole }: DashboardShellProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <DashboardSidebar
        user={user}
        userRole={userRole}
        collapsed={collapsed}
        onCollapseToggle={() => setCollapsed((prev) => !prev)}
      />
      <div className={`transition-all duration-300 ${collapsed ? "lg:pl-16" : "lg:pl-64"}`}>
        <DashboardHeader user={user} />
        <main className="p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
