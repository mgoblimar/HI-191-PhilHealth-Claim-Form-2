import { fillSamplePartII } from "@/app/actions/claims";
import { ActionForm } from "@/components/action-form";
import type { Claim } from "@/lib/domain/types";

/** Lets the rest of the flow be tried before the Part II forms exist. Remove it with the placeholders. */
export function SamplePartII({ claim }: { claim: Claim }) {
  return (
    <ActionForm
      action={fillSamplePartII}
      values={{ claimId: claim.id, version: claim.version }}
      label="Fill Part II with sample data"
      pendingLabel="Filling…"
      variant="secondary"
      confirm="Replace Part II of this claim with sample data? If the patient already signed, they will need to sign again."
    />
  );
}
