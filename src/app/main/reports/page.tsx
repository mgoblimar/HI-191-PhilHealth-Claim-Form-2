import type { Metadata } from "next";
import { ReportsPage } from "@/features/reports/reports-page";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Reports and Analytics" };

export default async function ClerkReportsPage({ searchParams }: PageProps<"/main/reports">) {
  const user = await requireRole("CLERK");
  return <ReportsPage user={user} query={await searchParams} />;
}
