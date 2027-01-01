import { Placeholder } from "@/components/placeholder";
import type { Claim } from "@/lib/domain/types";
import { SamplePartII } from "./sample-part-ii";

export function Stage21PartII({ claim }: { claim: Claim }) {
  return (
    <Placeholder
      owner="Je"
      file="src/features/cf2/stage-2-1-part-ii.tsx"
      todo={[
        "Items 1 to 7: patient, referral, confinement, disposition, accommodation, diagnoses",
        "Save with savePartII in src/lib/data/claims.ts, which clears the patient’s signature when something changed",
        "Mark the fields listed in claim.correction, if any",
      ]}
    >
      <SamplePartII claim={claim} />
    </Placeholder>
  );
}
