import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nandana Bakery | Stock & Sales",
  description: "A simple daily stock and sales workspace for Nandana Bakery.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <DashboardShell>{children}</DashboardShell>
      </body>
    </html>
  );
}
