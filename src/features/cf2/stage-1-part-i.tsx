import { Placeholder } from "@/components/placeholder";
import { Facts } from "@/components/ui";
import { FACILITIES } from "@/lib/data/accounts";
import type { Claim } from "@/lib/domain/types";

export function Stage1PartI({ claim }: { claim: Claim }) {
  const facility = FACILITIES.find((f) => f.id === claim.facilityId);
  return (
    <Placeholder
      owner="Lea"
      file="src/features/cf2/stage-1-part-i.tsx"
      todo={["Show Part I, filled in from the clerk’s facility"]}
    >
      <Facts
        items={[
          ["Accreditation number (PAN)", facility?.pan],
          ["Name", facility?.name],
          ["Address", facility && `${facility.street}, ${facility.city}, ${facility.province}`],
        ]}
      />
    </Placeholder>
  );
}
