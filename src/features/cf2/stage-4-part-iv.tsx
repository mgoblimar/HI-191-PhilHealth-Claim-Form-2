import { approveSignedClaim, savePartIVAction, submitApprovedClaim } from "@/app/actions/claims";
import { ActionForm } from "@/components/action-form";
import { Notice } from "@/components/ui";
import { ClaimDetails } from "@/features/cf2/claim-details";
import type { Claim } from "@/lib/domain/types";

export function Stage4PartIV({ claim }: { claim: Claim }) {
  const values = { claimId: claim.id, version: claim.version };
  const partIV = claim.partIV ?? null;

  return (
    <div className="space-y-6">
      <section className="panel">
        <h2 className="mb-3 text-lg font-bold">
          Part IV: Certification of Health Care Institution
        </h2>
        <p className="mb-4 text-sm text-ink-soft">
          I certify that services rendered were recorded in the patient’s chart and
          health care institution records and that the herein information given are
          true and correct.
        </p>

        {partIV && (
          <div className="mb-4">
            <Notice>
              <p className="text-sm">
                Saved: <strong>{partIV.representativeName}</strong> ({partIV.designation}) — signed{" "}
                {partIV.dateSigned}.
              </p>
            </Notice>
          </div>
        )}

        <ActionForm
          key={`${claim.id}-${claim.version}`}
          action={savePartIVAction}
          values={values}
          label="Save Part IV"
          pendingLabel="Saving…"
          variant="secondary"
        >
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <label>
              <span className="text-sm font-medium">
                Printed name of authorized HCI representative
              </span>
              <input
                name="representativeName"
                type="text"
                required
                defaultValue={partIV?.representativeName ?? ""}
                className="field mt-1 uppercase"
              />
            </label>
            <label>
              <span className="text-sm font-medium">Official capacity/designation</span>
              <input
                name="designation"
                type="text"
                required
                defaultValue={partIV?.designation ?? ""}
                className="field mt-1 uppercase"
              />
            </label>
            <label>
              <span className="text-sm font-medium">Date signed</span>
              <input
                name="dateSigned"
                type="date"
                required
                defaultValue={partIV?.dateSigned ?? ""}
                className="field mt-1"
              />
            </label>
            <p className="self-end pb-2 text-sm text-ink-soft">
              Signature: sign on the printed CF-2.
            </p>
          </div>
        </ActionForm>
      </section>

      <section className="panel">
        <h2 className="mb-3 text-lg font-bold">Check and submit</h2>
        {claim.status === "SIGNED" && (
          <ActionForm
            action={approveSignedClaim}
            values={values}
            label="Mark as checked"
            pendingLabel="Saving…"
          />
        )}
        {claim.status === "APPROVED" && (
          <ActionForm
            action={submitApprovedClaim}
            values={values}
            label="Submit claim"
            pendingLabel="Submitting…"
            confirm="Submit this claim? It cannot be edited afterwards."
          />
        )}
        {claim.status !== "SIGNED" && claim.status !== "APPROVED" && (
          <p className="text-sm text-ink-soft">
            You can check and submit this claim after the patient signs Part III-B.
          </p>
        )}
      </section>

      <section aria-labelledby="claim-summary-heading">
        <h2 id="claim-summary-heading" className="mb-3 text-lg font-bold">
          Claim summary
        </h2>
        <ClaimDetails claim={claim} />
      </section>
    </div>
  );
}
