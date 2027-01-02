import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requestItem10ChangesDoctorAction } from "@/app/actions/doctors";
import { ActionForm } from "@/components/action-form";
import { Facts, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { ClaimDetails } from "@/features/cf2/claim-details";
import { DoctorItem10Form } from "@/features/cf2/doctor-item10-form";
import { requireRole } from "@/lib/auth/session";
import { getClaim } from "@/lib/data/claims";
import {
  formatDoctorPrintedName,
  getProfessionalSignStatus,
  manilaDateMmDdYyyy,
  PROFESSIONAL_STATUS_LABELS,
} from "@/lib/domain/doctors";
import { peso } from "@/lib/domain/format";

export const metadata: Metadata = { title: "Review & Sign Item 10" };

export default function DoctorReviewClaimPage({ params }: PageProps<"/doctor/claims/[id]">) {
  return (
    <Suspense fallback={<p role="status">Loading claim…</p>}>
      <DoctorReviewContent params={params} />
    </Suspense>
  );
}

async function DoctorReviewContent({
  params,
}: {
  params: PageProps<"/doctor/claims/[id]">["params"];
}) {
  const user = await requireRole("DOCTOR");
  const { id } = await params;
  const claim = getClaim(user, Number(id));
  if (!claim || !user.accreditationNo) notFound();

  const entry = claim.partII.professionals.find((p) => p.accreditationNo === user.accreditationNo);
  if (!entry) notFound();

  const signStatus = getProfessionalSignStatus(entry);
  const canSign = signStatus === "PENDING_SIGNATURE" && claim.status !== "SUBMITTED";
  const todayMmDdYyyy = manilaDateMmDdYyyy(new Date().toISOString());

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Claim ${claim.seriesNo}`}
        intro={
          <span className="flex flex-wrap items-center gap-3">
            <StatusBadge status={claim.status} />
            <span className="text-sm">
              Your Item 10 status: <strong>{PROFESSIONAL_STATUS_LABELS[signStatus]}</strong>
            </span>
          </span>
        }
        actions={
          <Link href="/doctor/claims" className="btn btn-secondary">
            Back to claims
          </Link>
        }
      />

      {signStatus === "REJECTED" && entry.rejectionNote && (
        <Notice tone="danger">
          <p className="font-semibold">You returned this claim to the clerk for correction</p>
          <p className="mt-1">“{entry.rejectionNote}”</p>
          <p className="mt-1 text-sm text-ink-soft">
            You will be able to sign once the facility clerk updates the claim and resends it for approval.
          </p>
        </Notice>
      )}

      <ClaimDetails claim={claim} />

      {canSign && (
        <>
          <DoctorItem10Form
            key={`${claim.id}-${claim.version}`}
            claimId={claim.id}
            version={claim.version}
            accreditationNo={entry.accreditationNo}
            initialPrintedName={entry.name || formatDoctorPrintedName(user.name)}
            initialCoPay={entry.coPay}
            today={todayMmDdYyyy}
          />

          <details className="panel">
            <summary className="cursor-pointer font-semibold">
              Something is wrong with the clinical details — return to clerk
            </summary>
            <div className="mt-4">
              <ActionForm
                action={requestItem10ChangesDoctorAction}
                values={{ claimId: claim.id, version: claim.version }}
                label="Return to facility clerk"
                pendingLabel="Sending…"
                variant="secondary"
              >
                <label className="mb-4 block font-semibold">
                  What needs to be corrected?
                  <textarea
                    name="note"
                    required
                    maxLength={1000}
                    rows={3}
                    placeholder="e.g. Discharge diagnosis ICD-10 code should be J18.0, or I was not the attending physician on this case."
                    className="field mt-1 font-normal"
                  />
                </label>
              </ActionForm>
            </div>
          </details>
        </>
      )}

      {signStatus === "SIGNED" && (
        <section className="panel space-y-4 border-t-4 border-t-green" aria-labelledby="signed-item10">
          <h2 id="signed-item10" className="text-lg font-bold">
            Your Signed Part II Item 10 Attestation
          </h2>
          <Facts
            items={[
              ["Accreditation No.", entry.accreditationNo],
              ["Printed Name", entry.name],
              [
                "Declared Fees / Co-pay",
                entry.coPay === null
                  ? "No co-pay on top of PhilHealth Benefit"
                  : `With co-pay on top of PhilHealth Benefit (${peso(entry.coPay)})`,
              ],
              ["Date Signed", entry.dateSigned ?? "—"],
            ]}
          />
          {entry.signatureDataUrl && (
            <div>
              <p className="mb-1 text-sm text-ink-soft">Recorded signature</p>
              <div className="flex h-20 w-56 items-center justify-center rounded border border-ink/30 bg-paper p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={entry.signatureDataUrl}
                  alt={`Signature of ${entry.name}`}
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
