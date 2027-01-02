import type { Metadata } from "next";
import { DirectoryBrowser } from "@/components/directory/directory-browser";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Reference Directory" };

export default async function ReferenceDirectoryPage() {
  await requireRole("CLERK");
  return (
    <>
      <PageHeader
        title="Reference Directory"
        intro="Look up health facilities, healthcare professionals and PhilHealth members. Read-only."
      />
      <DirectoryBrowser />
    </>
  );
}
