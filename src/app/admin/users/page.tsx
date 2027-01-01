import type { Metadata } from "next";
import { Placeholder } from "@/components/placeholder";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "User Management" };

export default async function AdminUserManagementPage() {
  await requireRole("ADMIN");
  return (
    <>
      <PageHeader title="User Management" />
      <Placeholder
        owner="Je"
        file="src/app/admin/users/page.tsx"
        todo={[
          "List, add and deactivate users",
          "Assign a role, plus a facility for clerks or a PIN for patients",
        ]}
      />
    </>
  );
}
