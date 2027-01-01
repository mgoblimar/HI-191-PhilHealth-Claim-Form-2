import { approveSignedClaim, submitApprovedClaim } from "@/app/actions/claims";
import { ActionForm } from "@/components/action-form";
import { Placeholder } from "@/components/placeholder";
import type { Claim } from "@/lib/domain/types";

export function Stage4PartIV({ claim }: { claim: Claim }) {
  const values = { claimId: claim.id, version: claim.version };
  return (
    <Placeholder
      owner="Lea"
      file="src/features/cf2/stage-4-part-iv.tsx"
      todo={[
        "Part IV certification: authorized HCI representative, official capacity, date signed",
        "A full read-only summary of the claim to check before approving",
      ]}
    >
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
        <p>You can check and submit this claim after the patient signs Part III-B.</p>
      )}
    </Placeholder>
  );
}
