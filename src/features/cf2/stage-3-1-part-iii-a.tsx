import { getSettings } from "@/lib/data/part-iii";
import { computeBenefit } from "@/lib/domain/part-iii-a";
import type { Claim } from "@/lib/domain/types";
import { ChargesForm } from "./charges-form";

export function Stage31PartIIIA({ claim }: { claim: Claim }) {
  const { caseRates, discountRates } = getSettings();
  const { partII } = claim;
  return (
    <ChargesForm
      claimId={claim.id}
      version={claim.version}
      status={claim.status}
      saved={claim.partIIIA}
      professionals={partII.professionals}
      benefit={computeBenefit(caseRates, partII.firstCaseRate, partII.secondCaseRate)}
      rates={discountRates}
      reported={claim.correction?.parts ?? []}
    />
  );
}
