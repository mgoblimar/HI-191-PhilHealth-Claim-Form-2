import Link from "next/link";
import { CLAIM_STATUSES, STATUS_LABELS } from "@/lib/domain/status";
import type { Claim, ClaimStatus } from "@/lib/domain/types";

// Shades of PhilHealth green and yellow. Red only marks claims that need a fix.
const COLORS: Record<ClaimStatus, string> = {
  DRAFT: "#b9c6b4",
  PENDING_PATIENT_SIGNATURE: "#f2d900",
  NEEDS_CORRECTION: "#b3261e",
  SIGNED: "#9fd356",
  APPROVED: "#43b02a",
  SUBMITTED: "#1f5c2a",
};

/** Glass count cards, a donut and bars, all from the claims passed in. */
/** `reports` is the Reports page of this portal; each card opens it filtered. */
export function StatusOverview({ claims, reports }: { claims: Claim[]; reports: string }) {
  const rows = CLAIM_STATUSES.map((status) => ({
    status,
    count: claims.filter((c) => c.status === status).length,
  }));
  const total = claims.length;
  const countOf = (status: ClaimStatus) => claims.filter((c) => c.status === status).length;
  const slices = rows.map((r, i) => {
    const before = rows.slice(0, i).reduce((sum, x) => sum + x.count, 0);
    const pct = (n: number) => (total ? (n / total) * 100 : 0);
    return `${COLORS[r.status]} ${pct(before)}% ${pct(before + r.count)}%`;
  });

  return (
    <div className="mb-6 space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total claims", count: total, query: "", style: "from-[#1f5c2a] to-[#12401d] text-white" },
          { label: STATUS_LABELS.SUBMITTED, count: countOf("SUBMITTED"), query: "?status=SUBMITTED", style: "from-[#2f7d22] to-[#236318] text-white" },
          { label: STATUS_LABELS.PENDING_PATIENT_SIGNATURE, count: countOf("PENDING_PATIENT_SIGNATURE"), query: "?status=PENDING_PATIENT_SIGNATURE", style: "from-[#fce300] to-[#f6eb61] text-ink" },
          { label: STATUS_LABELS.NEEDS_CORRECTION, count: countOf("NEEDS_CORRECTION"), query: "?status=NEEDS_CORRECTION", style: "from-[#b3261e] to-[#8f1d17] text-white" },
        ].map((card) => (
          <Link
            key={card.label}
            href={`${reports}${card.query}`}
            className={`rounded-2xl bg-linear-to-br p-5 text-center shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${card.style}`}
          >
            <p className="text-5xl font-extrabold">{card.count}</p>
            <p className="mt-1 font-semibold">{card.label}</p>
          </Link>
        ))}
      </div>
      <section className="panel">
        <h2 className="mb-4 text-xl font-bold">Claims by status</h2>
        <div className="flex flex-col items-center gap-8 md:flex-row md:justify-around">
          <div
            aria-hidden="true"
            className="grid size-64 shrink-0 place-items-center rounded-full xl:size-72"
            style={{ background: total ? `conic-gradient(${slices.join(", ")})` : "#d5dfcf" }}
          >
            <p className="grid size-44 place-items-center content-center rounded-full bg-paper xl:size-48">
              <b className="text-5xl">{total}</b>
              <span>total claims</span>
            </p>
          </div>
          <ul className="w-full max-w-xl divide-y divide-rule text-lg">
            {rows.map(({ status, count }) => (
              <li key={status} className="flex items-center gap-3 py-2.5">
                <span aria-hidden="true" className="size-4 shrink-0 rounded-full" style={{ background: COLORS[status] }} />
                <span className="flex-1">{STATUS_LABELS[status]}</span>
                <b>{count}</b>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
