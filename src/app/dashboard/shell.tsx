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
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile backdrop - covers entire screen behind sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm md:hidden transition-opacity duration-300"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <DashboardSidebar
        user={user}
        userRole={userRole}
        collapsed={collapsed}
        onCollapseToggle={() => setCollapsed((prev) => !prev)}
        sidebarOpen={sidebarOpen}
        onSidebarToggle={() => setSidebarOpen((prev) => !prev)}
      />

      {/* Main content area - dynamic left padding based on sidebar state */}
      <div className={`transition-all duration-300 ${collapsed ? "lg:pl-16" : "lg:pl-64"}`}>
        <DashboardHeader
          user={user}
          onMenuToggle={() => setSidebarOpen((prev) => !prev)}
        />
        <main className="p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
