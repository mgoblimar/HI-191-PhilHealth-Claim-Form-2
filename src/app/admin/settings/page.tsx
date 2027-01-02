import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import { PartIIISettings } from "@/features/settings/part-iii-settings";
import { requireRole } from "@/lib/auth/session";
import { FACILITIES } from "@/lib/data/accounts";

export const metadata: Metadata = { title: "Settings" };

async function Content() {
  await requireRole("ADMIN");
  return (
    <>
      <PageHeader title="Settings" />
      <PartIIISettings />
      <div className="h-5" />
      <section className="panel overflow-x-auto">
        <h2 className="mb-1 text-lg font-bold">Facility profiles</h2>
        <p className="mb-3 text-ink-soft">
          These fill in Part I of the CF2. They are view only because the facility records belong to
          another group.
        </p>
        <table className="data-table">
          <thead>
            <tr><th>PAN</th><th>Name</th><th>Address</th></tr>
          </thead>
          <tbody>
            {FACILITIES.map((f) => (
              <tr key={f.id}>
                <td>{f.pan}</td>
                <td>{f.name}</td>
                <td>{f.street}, {f.city}, {f.province}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
