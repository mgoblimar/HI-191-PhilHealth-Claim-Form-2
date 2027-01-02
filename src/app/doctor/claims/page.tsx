import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Notice, PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";
import { FACILITIES, MEMBERS } from "@/lib/data/accounts";
import { listClaims } from "@/lib/data/claims";
import { getProfessionalSignStatus, PROFESSIONAL_STATUS_LABELS } from "@/lib/domain/doctors";
import { formatDate, memberName, peso } from "@/lib/domain/format";
import type { Claim, ClaimProfessional, ProfessionalSignStatus } from "@/lib/domain/types";

export const metadata: Metadata = { title: "Claims for Signing" };

const STATUS_BADGE_STYLES: Record<ProfessionalSignStatus, string> = {
  NOT_SENT: "border-ink/30 bg-ground text-ink-soft",
  PENDING_SIGNATURE: "border-yellow-deep bg-yellow text-ink",
  SIGNED: "border-green bg-green/25 text-ink",
  REJECTED: "border-danger bg-danger-wash text-danger",
};

function findOwnEntry(claim: Claim, accreditationNo: string): ClaimProfessional | undefined {
  return claim.partII.professionals.find((p) => p.accreditationNo === accreditationNo);
}

export default function DoctorClaimsPage() {
  return (
    <>
      <PageHeader
        title="Claims for Signing"
        intro="Review each CF2 sent to your accredited account, adjust your printed name or co-pay details if needed, and sign Part II Item 10."
      />
      <Suspense fallback={<p role="status">Loading claims…</p>}>
        <DoctorClaimsList />
      </Suspense>
    </>
  );
}

async function DoctorClaimsList() {
  const user = await requireRole("DOCTOR");
  const accNo = user.accreditationNo ?? "";

  const rows = listClaims(user)
    .map((claim) => {
      const entry = findOwnEntry(claim, accNo);
      const signStatus = entry ? getProfessionalSignStatus(entry) : "NOT_SENT";
      return { claim, entry, signStatus };
    })
    .sort(
      (a, b) =>
        Number(b.signStatus === "PENDING_SIGNATURE") - Number(a.signStatus === "PENDING_SIGNATURE") ||
        (b.claim.partII.dischargedAt ?? "").localeCompare(a.claim.partII.dischargedAt ?? ""),
    );

  const pending = rows.filter((r) => r.signStatus === "PENDING_SIGNATURE" && r.claim.status !== "SUBMITTED");

  return (
    <>
      {pending.length > 0 && (
        <section aria-label="Pending approvals" className="mb-6 space-y-2">
          {pending.map(({ claim }) => (
            <Notice key={claim.id}>
              <strong>{claim.seriesNo}:</strong> Waiting for your Part II Item 10 review and signature.
              <Link className="link ml-2" href={`/doctor/claims/${claim.id}`}>
                Review &amp; sign
              </Link>
            </Notice>
          ))}
        </section>
      )}

      <div className="overflow-x-auto rounded-md border border-rule bg-paper">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Series no.</th>
              <th scope="col">Facility</th>
              <th scope="col">Patient</th>
              <th scope="col">Confinement</th>
              <th scope="col" className="num">Your co-pay</th>
              <th scope="col">Your Item 10 status</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ claim, entry, signStatus }) => {
              const facility = FACILITIES.find((f) => f.id === claim.facilityId);
              const member = MEMBERS.find((m) => m.id === claim.memberId);
              const actionable = signStatus === "PENDING_SIGNATURE" && claim.status !== "SUBMITTED";
              return (
                <tr key={claim.id}>
                  <td className="whitespace-nowrap tabular-nums">{claim.seriesNo}</td>
                  <td>{facility?.name ?? claim.facilityId}</td>
                  <td>{member ? memberName(member) : claim.memberId}</td>
                  <td className="whitespace-nowrap">
                    {formatDate(claim.partII.admittedAt)} to {formatDate(claim.partII.dischargedAt)}
                  </td>
                  <td className="num">
                    {entry ? (entry.coPay === null ? "No co-pay" : peso(entry.coPay)) : "—"}
                  </td>
                  <td>
                    <span
                      className={`inline-block rounded-sm border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${STATUS_BADGE_STYLES[signStatus]}`}
                    >
                      {PROFESSIONAL_STATUS_LABELS[signStatus]}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    <Link
                      href={`/doctor/claims/${claim.id}`}
                      className={actionable ? "btn btn-primary" : "link"}
                    >
                      {actionable ? "Review & sign" : "View"}
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="p-5">
            No claims sent to your account yet. A claim appears here when a facility clerk sends your
            Part II Item 10 entry for approval.
          </p>
        )}
      </div>
    </>
  );
}
