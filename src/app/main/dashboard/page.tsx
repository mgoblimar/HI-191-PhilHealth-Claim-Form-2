import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { StatusOverview } from "@/components/status-overview";
import { PageHeader, StatusBadge } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";
import { MEMBERS } from "@/lib/data/accounts";
import { listClaims } from "@/lib/data/claims";
import { formatDate, manilaDate, memberName } from "@/lib/domain/format";
import { FILING_LIMIT_DAYS, filingDeadlines } from "@/lib/domain/reports";
import type { Claim } from "@/lib/domain/types";

export const metadata: Metadata = { title: "Dashboard" };

const WAITING = ["NEEDS_CORRECTION", "SIGNED", "APPROVED"];

function patient(claim: Claim) {
  const member = MEMBERS.find((m) => m.id === claim.memberId);
  return member ? memberName(member) : claim.memberId;
}

async function Content() {
  const user = await requireRole("CLERK");
  const claims = listClaims(user);
  const waiting = claims.filter((c) => WAITING.includes(c.status));
  const urgent = filingDeadlines(claims, manilaDate(new Date().toISOString()))
    .filter((d) => d.flag !== "OK")
    .sort((a, b) => b.days - a.days);

  return (
    <>
      <PageHeader
        title="Dashboard"
        intro={`Welcome back, ${user.name}. Today is ${formatDate(manilaDate(new Date().toISOString()))}.`}
        actions={<Link href="/main/claims/new" className="btn btn-primary min-h-12 text-base">+ Create new claim</Link>}
      />
      <StatusOverview claims={claims} reports="/main/reports" />

      <section className="panel mb-6">
        <h2 className="mb-3 text-xl font-bold">Waiting for you</h2>
        {waiting.length === 0 ? (
          <p>No claims need your action.</p>
        ) : (
          <ul className="divide-y divide-rule">
            {waiting.map((claim) => (
              <li key={claim.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="font-semibold">{patient(claim)}</span>
                <StatusBadge status={claim.status} />
                <Link href={`/main/claims/${claim.id}`} className="link">Open claim</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2 className="mb-1 text-xl font-bold">Near or past the filing limit</h2>
        <p className="mb-3 text-ink-soft">File within {FILING_LIMIT_DAYS} days from discharge.</p>
        {urgent.length === 0 ? (
          <p>No claims are near the limit.</p>
        ) : (
          <ul className="divide-y divide-rule">
            {urgent.map(({ claim, days, flag }) => (
              <li key={claim.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="font-semibold">{patient(claim)}</span>
                <span className={flag === "LATE" ? "font-semibold text-danger" : ""}>
                  {days} days since discharge{flag === "LATE" ? " (late)" : ""}
                </span>
                <span className="text-sm text-ink-soft">{formatDate(claim.partII.dischargedAt?.slice(0, 10) ?? null)}</span>
                <Link href={`/main/claims/${claim.id}`} className="link">Open claim</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
