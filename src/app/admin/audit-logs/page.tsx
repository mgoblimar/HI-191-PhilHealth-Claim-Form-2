import type { Metadata } from "next";
import { Placeholder } from "@/components/placeholder";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Audit Logs" };

export default async function AdminAuditLogsPage() {
  await requireRole("ADMIN");
  return (
    <>
      <PageHeader title="Audit Logs" />
      <Placeholder
        owner="Je"
        file="src/app/admin/audit-logs/page.tsx"
        todo={[
          "List entries from the audit log, newest first",
          "Filter by user, action, claim and date",
        ]}
      />
    </>
  );
}
