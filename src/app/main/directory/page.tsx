import type { Metadata } from "next";
import { Placeholder } from "@/components/placeholder";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Reference Directory" };

export default async function ReferenceDirectoryPage() {
  await requireRole("CLERK");
  return (
    <>
      <PageHeader title="Reference Directory" />
      <Placeholder
        owner="MacB"
        file="src/app/main/directory/page.tsx"
        todo={[
          "Read-only lists of health facilities, healthcare professionals and PhilHealth members",
          "Search by name, PAN, accreditation number or PIN",
          "Read the other groups’ tables through src/lib/supabase once their names are final",
        ]}
      />
    </>
  );
}
