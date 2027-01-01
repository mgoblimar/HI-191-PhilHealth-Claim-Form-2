import type { Metadata } from "next";
import { Placeholder } from "@/components/placeholder";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  await requireRole("ADMIN");
  return (
    <>
      <PageHeader title="Settings" />
      <Placeholder
        owner="Lea"
        file="src/app/admin/settings/page.tsx"
        todo={[
          "Facility profile and system settings",
          "Discount rates, case rates and signature style come with feat/cf2-part-iii",
        ]}
      />
    </>
  );
}
