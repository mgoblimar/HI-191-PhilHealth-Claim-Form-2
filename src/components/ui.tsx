import type { ReactNode } from "react";
import { STATUS_LABELS } from "@/lib/domain/status";
import type { ClaimStatus } from "@/lib/domain/types";

export function PageHeader({ title, intro, actions }: { title: string; intro?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        {intro && <p className="mt-1 max-w-2xl text-ink-soft">{intro}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

const STATUS_STYLES: Record<ClaimStatus, string> = {
  DRAFT: "border-ink/40 bg-paper",
  PENDING_PATIENT_SIGNATURE: "border-yellow-deep bg-yellow",
  NEEDS_CORRECTION: "border-danger bg-danger-wash text-danger",
  SIGNED: "border-green-mid bg-green-mid/30",
  APPROVED: "border-green bg-green",
  SUBMITTED: "border-ink bg-ink text-paper",
};

export function StatusBadge({ status }: { status: ClaimStatus }) {
  return (
    <span
      className={`inline-block rounded-sm border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "danger"; children: ReactNode }) {
  const style = tone === "danger" ? "border-danger bg-danger-wash" : "border-yellow-deep bg-notice-wash";
  return <div className={`rounded-md border-2 px-4 py-3 ${style}`}>{children}</div>;
}

/** Label and value pairs for read-only claim details. */
export function Facts({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-ink-soft">{label}</dt>
          <dd className="font-medium">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
