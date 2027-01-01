import type { Metadata } from "next";
import { Placeholder } from "@/components/placeholder";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  await requireRole("ADMIN");
  return (
    <>
      <PageHeader title="Dashboard" />
      <Placeholder
        owner="Lea"
        file="src/app/admin/dashboard/page.tsx"
        todo={[
          "Claims by status across all facilities",
          "Recent audit log entries",
        ]}
      />
    </>
  );
}
