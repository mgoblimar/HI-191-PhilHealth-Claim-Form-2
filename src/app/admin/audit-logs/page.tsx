import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";
import { USERS } from "@/lib/data/accounts";
import { listAuditLogs, type AuditLogFilters } from "@/lib/data/audit-logs";
import { AUDIT_ACTION_LABELS, AUDIT_ACTION_ORDER, ROLE_LABELS } from "@/lib/domain/audit";
import { formatTimestamp } from "@/lib/domain/format";
import type { AuditAction } from "@/lib/domain/types";

export const metadata: Metadata = { title: "Audit Logs" };

const VALID_ACTIONS = new Set<string>(AUDIT_ACTION_ORDER);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function parseFilters(raw: Record<string, string | string[] | undefined>): {
  filters: AuditLogFilters;
  hasActive: boolean;
} {
  const userRaw = firstParam(raw.userId).trim();
  const parsedUserId = /^\d+$/.test(userRaw) ? Number(userRaw) : null;

  const actionRaw = firstParam(raw.action).trim();
  const parsedAction = VALID_ACTIONS.has(actionRaw) ? (actionRaw as AuditAction) : null;

  const claimQuery = firstParam(raw.claim).trim();
  const fromRaw = firstParam(raw.from).trim();
  const fromDate = DATE_RE.test(fromRaw) ? fromRaw : "";
  const toRaw = firstParam(raw.to).trim();
  const toDate = DATE_RE.test(toRaw) ? toRaw : "";

  const hasActive = Boolean(parsedUserId || parsedAction || claimQuery || fromDate || toDate);

  return {
    filters: {
      userId: parsedUserId,
      action: parsedAction,
      claimQuery,
      fromDate,
      toDate,
    },
    hasActive,
  };
}

export default function AdminAuditLogsPage({ searchParams }: PageProps<"/admin/audit-logs">) {
  return (
    <>
      <PageHeader
        title="Audit Logs"
        intro="Chronological record of claim and system activity, newest first."
      />
      <Suspense fallback={<p role="status">Loading audit logs…</p>}>
        <AuditLogsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function AuditLogsContent({
  searchParams,
}: {
  searchParams: PageProps<"/admin/audit-logs">["searchParams"];
}) {
  const user = await requireRole("ADMIN");
  const rawParams = await searchParams;
  const { filters, hasActive } = parseFilters(rawParams);
  const rows = listAuditLogs(user, filters);

  const formKey = [
    filters.userId ?? "",
    filters.action ?? "",
    filters.claimQuery ?? "",
    filters.fromDate ?? "",
    filters.toDate ?? "",
  ].join("|");

  return (
    <div className="space-y-5">
      <section className="panel" aria-label="Filter audit logs">
        <form key={formKey} method="GET" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">User</span>
            <select
              name="userId"
              defaultValue={filters.userId ? String(filters.userId) : ""}
              className="field"
            >
              <option value="">All users</option>
              {USERS.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({ROLE_LABELS[u.role]})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">Action</span>
            <select name="action" defaultValue={filters.action ?? ""} className="field">
              <option value="">All actions</option>
              {AUDIT_ACTION_ORDER.map((action) => (
                <option key={action} value={action}>
                  {AUDIT_ACTION_LABELS[action]}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">Claim</span>
            <input
              type="text"
              name="claim"
              defaultValue={filters.claimQuery ?? ""}
              placeholder="CF2-000001 or ID"
              className="field"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">From date</span>
            <input
              type="date"
              name="from"
              defaultValue={filters.fromDate ?? ""}
              className="field tabular-nums"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">To date</span>
            <input
              type="date"
              name="to"
              defaultValue={filters.toDate ?? ""}
              className="field tabular-nums"
            />
          </label>

          <div className="flex items-end gap-2">
            <button type="submit" className="btn btn-primary flex-1">
              Filter
            </button>
            {hasActive && (
              <Link href="/admin/audit-logs" className="btn btn-secondary">
                Reset
              </Link>
            )}
          </div>
        </form>
      </section>

      <div className="overflow-x-auto rounded-md border border-rule bg-paper">
        <div className="flex items-center justify-between border-b border-rule px-4 py-2.5 text-sm text-ink-soft">
          <span>
            {rows.length} {rows.length === 1 ? "entry" : "entries"}
            {hasActive ? " matching filters" : ""}
          </span>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Date &amp; Time</th>
              <th scope="col">User</th>
              <th scope="col">Role</th>
              <th scope="col">Action</th>
              <th scope="col">Claim</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="whitespace-nowrap tabular-nums">{formatTimestamp(row.at)}</td>
                <td className="font-medium">{row.userName}</td>
                <td>
                  <span className="inline-block rounded-sm border border-rule bg-ground px-2 py-0.5 text-xs font-semibold">
                    {ROLE_LABELS[row.role]}
                  </span>
                </td>
                <td>{AUDIT_ACTION_LABELS[row.action] ?? row.action}</td>
                <td className="whitespace-nowrap tabular-nums">
                  {row.claimSeriesNo ? (
                    row.claimSeriesNo
                  ) : row.claimDeleted ? (
                    <span className="text-ink-soft">Claim #{row.claimId} (deleted)</span>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="p-5 text-sm text-ink-soft">
            {hasActive
              ? "No audit log entries match your selected filters."
              : "No audit log entries recorded yet."}
          </p>
        )}
      </div>
    </div>
  );
}
