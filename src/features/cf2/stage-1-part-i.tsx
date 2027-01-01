import { FACILITIES } from "@/lib/data/accounts";
import type { Claim, Facility } from "@/lib/domain/types";

const FIELDS: { key: keyof Omit<Facility, "id">; label: string; wide?: boolean }[] = [
  { key: "pan", label: "PhilHealth Accreditation Number (PAN)", wide: true },
  { key: "name", label: "Name of Health Care Institution", wide: true },
  { key: "street", label: "Building number and street name", wide: true },
  { key: "city", label: "City/Municipality" },
  { key: "province", label: "Province" },
];

export function Stage1PartI({ claim }: { claim: Claim }) {
  const facility = FACILITIES.find((f) => f.id === claim.facilityId);
  return (
    <section className="panel">
      <h2 className="mb-1 text-lg font-bold">Part I: Health Care Institution information</h2>
      <p className="mb-4 text-sm text-ink-soft">
        Filled in automatically from the clerk’s facility.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map(({ key, label, wide }) => (
          <label key={key} className={wide ? "sm:col-span-2" : ""}>
            <span className="text-sm font-medium">{label}</span>
            <input
              name={key}
              value={facility?.[key] ?? ""}
              readOnly
              disabled
              className="field mt-1 uppercase"
            />
          </label>
        ))}
      </div>
    </section>
  );
}
