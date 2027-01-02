import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { StatusOverview } from "@/components/status-overview";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";
import { listAuditLogs } from "@/lib/data/audit-logs";
import { listClaims } from "@/lib/data/claims";
import { formatTimestamp } from "@/lib/domain/format";

export const metadata: Metadata = { title: "Dashboard" };

async function Content() {
  const user = await requireRole("ADMIN");
  const claims = listClaims(user);
  const recent = [...listAuditLogs(user)].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);

  return (
    <>
      <PageHeader title="Dashboard" intro="Claims across all facilities." />
      <StatusOverview claims={claims} reports="/admin/reports" />

      <section className="panel overflow-x-auto">
        <h2 className="mb-3 text-xl font-bold">Recent activity</h2>
        <table className="data-table">
          <thead>
            <tr><th>When</th><th>Action</th><th>Claim</th></tr>
          </thead>
          <tbody>
            {recent.map((log) => (
              <tr key={log.id}>
                <td>{formatTimestamp(log.at)}</td>
                <td className="capitalize">{log.action.replaceAll("_", " ").toLowerCase()}</td>
                <td>{log.claimSeriesNo ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Link href="/admin/audit-logs" className="link mt-3 inline-block">See all audit logs</Link>
      </section>
    </>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
