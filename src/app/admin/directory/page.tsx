import type { Metadata } from "next";
import { Suspense } from "react";
import { DirectoryBrowser } from "@/components/directory/directory-browser";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Reference Directory" };

export default function AdminReferenceDirectoryPage() {
  return (
    <>
      <PageHeader
        title="Reference Directory"
        intro="Look up health facilities, healthcare professionals and PhilHealth members. Read-only."
      />
      <Suspense fallback={<p role="status">Loading directory…</p>}>
        <AdminReferenceDirectoryContent />
      </Suspense>
    </>
  );
}

async function AdminReferenceDirectoryContent() {
  await requireRole("ADMIN");
  return <DirectoryBrowser />;
}
