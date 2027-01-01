import type { Metadata } from "next";
import { Placeholder } from "@/components/placeholder";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Reference Directory" };

export default async function AdminReferenceDirectoryPage() {
  await requireRole("ADMIN");
  return (
    <>
      <PageHeader title="Reference Directory" />
      <Placeholder
        owner="MacB"
        file="src/app/admin/directory/page.tsx"
        todo={[
          "The same read-only lists as the Main Portal",
        ]}
      />
    </>
  );
}
