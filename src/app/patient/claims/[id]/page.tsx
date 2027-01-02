import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { reportProblemAction } from "@/app/actions/part-iii";
import { ActionForm } from "@/components/action-form";
import { PrintButton } from "@/components/print-button";
import { Notice, PageHeader, StatusBadge } from "@/components/ui";
import { ChargesSummary } from "@/features/cf2/charges-summary";
import { ClaimDetails } from "@/features/cf2/claim-details";
import { ConsentRecord } from "@/features/cf2/consent-record";
import { CorrectionNotice } from "@/features/cf2/correction-notice";
import { LogView } from "@/features/cf2/log-view";
import { requireRole } from "@/lib/auth/session";
import { getClaim } from "@/lib/data/claims";
import { REPORTABLE_PARTS } from "@/lib/domain/status";
import type { Claim } from "@/lib/domain/types";

export const metadata: Metadata = { title: "Review claim" };

export default async function ReviewClaimPage({ params }: PageProps<"/patient/claims/[id]">) {
  const user = await requireRole("PATIENT");
  const claim = getClaim(user, Number((await params).id));
  if (!claim) notFound();

  const header = (
    <PageHeader
      title={`Claim ${claim.seriesNo}`}
      intro={<StatusBadge status={claim.status} />}
      actions={claim.partIIIB && <PrintButton label="Print CF2 summary" />}
    />
  );
  if (claim.status === "DRAFT") {
    return (
      <>
        {header}
        <Notice>{claim.patientNotice?.message ?? "The facility is updating this claim."}</Notice>
      </>
    );
  }
  return (
    <>
      <LogView claimId={claim.id} version={claim.version} />
      {header}
      <CorrectionNotice claim={claim} />
      <div className="space-y-5">
        <ClaimDetails claim={claim} />
        <ChargesSummary partIIIA={claim.partIIIA} forPatient />
        <ConsentRecord claim={claim} />
        {claim.status === "PENDING_PATIENT_SIGNATURE" && <NextSteps claim={claim} />}
      </div>
    </>
  );
}

function NextSteps({ claim }: { claim: Claim }) {
  return (
    <div className="space-y-4">
      <Link href={`/patient/claims/${claim.id}/sign`} className="btn btn-primary">
        Everything is right, sign Part III-B
      </Link>
      <details className="panel">
        <summary className="font-semibold">Something is wrong, report a problem</summary>
        <div className="mt-4">
          <ActionForm
            action={reportProblemAction}
            values={{ claimId: claim.id, version: claim.version }}
            label="Send to the facility"
            pendingLabel="Sending…"
            variant="secondary"
          >
            <fieldset>
              <legend className="font-semibold">Which parts look wrong?</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {Object.entries(REPORTABLE_PARTS).map(([part, { label }]) => (
                  <label key={part} className="flex items-center gap-2">
                    <input type="checkbox" name="parts" value={part} className="size-4 accent-link" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="my-4 block font-semibold">
              What is wrong?
              <textarea name="note" required maxLength={1000} rows={3} className="field mt-1 font-normal" />
            </label>
          </ActionForm>
        </div>
      </details>
    </div>
  );
}
