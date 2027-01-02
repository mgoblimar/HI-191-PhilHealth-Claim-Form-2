import type { Metadata } from "next";
import Link from "next/link";
import { removeClaim } from "@/app/actions/claims";
import { ActionForm } from "@/components/action-form";
import { PageHeader, StatusBadge } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";
import { MEMBERS } from "@/lib/data/accounts";
import { listClaims } from "@/lib/data/claims";
import { formatDate, memberName } from "@/lib/domain/format";

export const metadata: Metadata = { title: "Claim Management" };

// For MacB to extend: search, status filter, sorting and paging.
export default async function ClaimManagementPage() {
  const user = await requireRole("CLERK");
  const claims = listClaims(user).toReversed();
  return (
    <>
      <PageHeader
        title="Claim Management"
        intro="Claims of your facility, newest first."
        actions={
          <Link href="/main/claims/new" className="btn btn-primary">
            New claim
          </Link>
        }
      />
      <div className="overflow-x-auto rounded-md border border-rule bg-paper">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Series no.</th>
              <th scope="col">Patient</th>
              <th scope="col">Discharged</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {claims.map((claim) => {
              const member = MEMBERS.find((m) => m.id === claim.memberId);
              return (
                <tr key={claim.id}>
                  <td className="whitespace-nowrap tabular-nums">{claim.seriesNo}</td>
                  <td>{member ? memberName(member) : claim.memberId}</td>
                  <td className="whitespace-nowrap">{formatDate(claim.partII.dischargedAt)}</td>
                  <td>
                    <StatusBadge status={claim.status} />
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <Link href={`/main/claims/${claim.id}`} className="link">
                        View
                      </Link>
                      {claim.status !== "SUBMITTED" && (
                        <Link href={`/main/claims/${claim.id}/edit/1`} className="link">
                          Edit
                        </Link>
                      )}
                      {claim.status === "PENDING_PATIENT_SIGNATURE" && (
                        <Link href={`/main/claims/${claim.id}/edit/3-2`} className="link">
                          Record consent
                        </Link>
                      )}
                      {claim.status === "DRAFT" && (
                        <ActionForm
                          action={removeClaim}
                          values={{ claimId: claim.id }}
                          label="Delete"
                          pendingLabel="Deleting…"
                          variant="text-danger"
                          confirm={`Delete ${claim.seriesNo}? This cannot be undone.`}
                        />
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {claims.length === 0 && <p className="p-5">No claims yet. Start one with New claim.</p>}
      </div>
    </>
  );
}
