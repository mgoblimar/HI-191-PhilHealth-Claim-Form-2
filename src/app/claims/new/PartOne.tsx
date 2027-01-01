import type { Facility } from "./types";

const fields: { key: keyof Facility; label: string; wide?: boolean }[] = [
  { key: "pan", label: "PhilHealth Accreditation Number (PAN)", wide: true },
  { key: "name", label: "Name of Health Care Institution", wide: true },
  { key: "street", label: "Building number and street name", wide: true },
  { key: "city", label: "City/Municipality" },
  { key: "province", label: "Province" },
];

export default function PartOne({ facility }: { facility: Facility }) {
  return (
    <section>
      <h2 className="bg-green-900 px-4 py-2 font-semibold text-white">
        Part I: Health Care Institution information
      </h2>
      <div className="grid gap-4 p-4 sm:grid-cols-2">
        {fields.map(({ key, label, wide }) => (
          <label key={key} className={wide ? "sm:col-span-2" : ""}>
            <span className="text-sm">{label}</span>
            <input
              name={key}
              value={facility[key]}
              readOnly
              className="mt-1 w-full rounded border border-gray-300 bg-gray-100 p-2 uppercase"
            />
          </label>
        ))}
      </div>
    </section>
  );
}
