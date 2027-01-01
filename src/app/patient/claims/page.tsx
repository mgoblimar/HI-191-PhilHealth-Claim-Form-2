import type { Metadata } from "next";
import { Placeholder } from "@/components/placeholder";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "My Claims" };

export default async function MyClaimsPage() {
  await requireRole("PATIENT");
  return (
    <>
      <PageHeader title="My Claims" />
      <Placeholder
        owner="Xenix"
        file="src/app/patient/claims/page.tsx"
        todo={["View, review and sign Part III-B", "Built in the branch feat/cf2-part-iii"]}
      />
    </>
  );
}
