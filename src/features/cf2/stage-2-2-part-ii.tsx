import { Placeholder } from "@/components/placeholder";
import type { Claim } from "@/lib/domain/types";
import { SamplePartII } from "./sample-part-ii";

export function Stage22PartII({ claim }: { claim: Claim }) {
  return (
    <Placeholder
      owner="MacB"
      file="src/features/cf2/stage-2-2-part-ii.tsx"
      todo={[
        "Items 8 to 10: special considerations, case rates, professionals and their co-pays",
        "Save with savePartII in src/lib/data/claims.ts, which clears the patient’s signature when something changed",
        "Part III-A reads the case rates and the item 10 co-pays from here",
      ]}
    >
      <SamplePartII claim={claim} />
    </Placeholder>
  );
}
