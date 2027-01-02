import type { Metadata } from "next";
import { Placeholder } from "@/components/placeholder";
import { PageHeader } from "@/components/ui";
import { PartIIISettings } from "@/features/settings/part-iii-settings";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  await requireRole("ADMIN");
  return (
    <>
      <PageHeader title="Settings" />
      <PartIIISettings />
      <div className="h-5" />
      <Placeholder
        owner="Lea"
        file="src/app/admin/settings/page.tsx"
        todo={[
          "Facility profile and system settings",
        ]}
      />
    </>
  );
}
