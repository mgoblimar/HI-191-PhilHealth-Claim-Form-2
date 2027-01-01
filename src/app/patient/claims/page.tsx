import type { Metadata } from "next";
import Link from "next/link";
import { Notice, PageHeader, StatusBadge } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";
import { FACILITIES } from "@/lib/data/accounts";
import { listClaims } from "@/lib/data/claims";
import { formatDate, peso } from "@/lib/domain/format";
import { totalsOf } from "@/lib/domain/part-iii-a";
import type { Claim } from "@/lib/domain/types";

export const metadata: Metadata = { title: "My Claims" };

const isPending = (claim: Claim) => claim.status === "PENDING_PATIENT_SIGNATURE";

/** Claims waiting for a signature first, then the newest discharge. */
function byUrgency(a: Claim, b: Claim): number {
  return (
    Number(isPending(b)) - Number(isPending(a)) ||
    (b.partII.dischargedAt ?? "").localeCompare(a.partII.dischargedAt ?? "")
  );
}

export default async function MyClaimsPage() {
  const user = await requireRole("PATIENT");
  const claims = listClaims(user).sort(byUrgency);
  const notices = claims.filter((claim) => claim.patientNotice);
  return (
    <>
      <PageHeader title="My Claims" intro="Check each claim, then sign Part III-B so the facility can file it." />
      {notices.length > 0 && (
        <section aria-label="Notices" className="mb-6 space-y-2">
          {notices.map((claim) => (
            <Notice key={claim.id}>
              <strong>{claim.seriesNo}:</strong> {claim.patientNotice?.message}
              {isPending(claim) && (
                <Link className="link ml-2" href={`/patient/claims/${claim.id}`}>
                  Review & sign
                </Link>
              )}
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
              <th scope="col">Confinement</th>
              <th scope="col" className="num">Total co-pay</th>
              <th scope="col">Status</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {claims.map((claim) => {
              const isUpdating = claim.status === "DRAFT";
              return (
                <tr key={claim.id}>
                  <td className="whitespace-nowrap tabular-nums">{claim.seriesNo}</td>
                  <td>{FACILITIES.find((f) => f.id === claim.facilityId)?.name}</td>
                  <td>
                    {formatDate(claim.partII.admittedAt)} to {formatDate(claim.partII.dischargedAt)}
                  </td>
                  <td className="num">
                    {claim.partIIIA && !isUpdating ? peso(totalsOf(claim.partIIIA).totalCoPay) : "—"}
                  </td>
                  <td>
                    <StatusBadge status={claim.status} />
                  </td>
                  <td className="whitespace-nowrap">
                    {isUpdating ? (
                      "Being updated"
                    ) : (
                      <Link
                        href={`/patient/claims/${claim.id}`}
                        className={isPending(claim) ? "btn btn-primary" : "link"}
                      >
                        {isPending(claim) ? "Review & sign" : "View"}
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {claims.length === 0 && (
          <p className="p-5">No claims yet. A claim appears here when a facility sends it to you.</p>
        )}
      </div>
    </>
  );
}
