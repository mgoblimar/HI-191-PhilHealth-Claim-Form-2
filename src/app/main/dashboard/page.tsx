import type { Metadata } from "next";
import { Placeholder } from "@/components/placeholder";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  await requireRole("CLERK");
  return (
    <>
      <PageHeader title="Dashboard" />
      <Placeholder
        owner="Lea"
        file="src/app/main/dashboard/page.tsx"
        todo={[
          "Claims waiting for the clerk: needs correction, signed, approved",
          "Claims near the 60-day filing limit",
          "Shortcut to start a new claim",
        ]}
      />
    </>
  );
}
