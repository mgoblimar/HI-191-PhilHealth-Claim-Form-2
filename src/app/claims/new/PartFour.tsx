import type { PartFourData } from "./types";

type Props = { value: PartFourData; onChange: (value: PartFourData) => void };

export default function PartFour({ value, onChange }: Props) {
  const input = (key: keyof PartFourData, label: string, type = "text") => (
    <label>
      <span className="text-sm">{label}</span>
      <input
        name={key}
        type={type}
        value={value[key]}
        onChange={(e) =>
          onChange({
            ...value,
            [key]: type === "text" ? e.target.value.toUpperCase() : e.target.value,
          })
        }
        className="mt-1 w-full rounded border border-gray-400 p-2"
      />
    </label>
  );

  return (
    <section>
      <h2 className="bg-green-900 px-4 py-2 font-semibold text-white">
        Part IV: Certification of Health Care Institution
      </h2>
      <div className="grid gap-4 p-4 sm:grid-cols-2">
        <p className="sm:col-span-2">
          I certify that services rendered were recorded in the patient’s chart and
          health care institution records and that the herein information given are
          true and correct.
        </p>
        {input("representativeName", "Printed name of authorized HCI representative")}
        {input("designation", "Official capacity/designation")}
        {input("dateSigned", "Date signed", "date")}
        <p className="text-sm text-gray-600">Signature: sign on the printed CF-2.</p>
      </div>
    </section>
  );
}
