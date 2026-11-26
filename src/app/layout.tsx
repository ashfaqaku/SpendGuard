import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/toaster";
import SecurityInitializer from "@/components/security-initializer";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "SpendGuard - Track & Optimize Your SaaS Subscriptions",
  description: "Track, manage, and optimize your SaaS and AI tool subscriptions. Detect waste and never miss a renewal.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <SecurityInitializer />
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}