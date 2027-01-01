import type { Metadata } from "next";
import { Placeholder } from "@/components/placeholder";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Reports and Analytics" };

export default async function AdminReportsAndAnalyticsPage() {
  await requireRole("ADMIN");
  return (
    <>
      <PageHeader title="Reports and Analytics" />
      <Placeholder
        owner="Xenix"
        file="src/app/admin/reports/page.tsx"
        todo={[
          "Built in the branch feat/cf2-part-iii",
        ]}
      />
    </>
  );
}
