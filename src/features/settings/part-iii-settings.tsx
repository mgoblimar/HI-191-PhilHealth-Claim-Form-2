import { savePartIIISettings } from "@/app/actions/part-iii";
import { ActionForm } from "@/components/action-form";
import { getSettings } from "@/lib/data/part-iii";
import { peso } from "@/lib/domain/format";
import type { DiscountRates, SignatureStyle } from "@/lib/domain/types";

const STYLES: Record<SignatureStyle, string> = {
  TYPED: "Typed name and a checkbox",
  PAD: "Drawn on a signature pad",
};

const RATES: [keyof DiscountRates, string][] = [
  ["SENIOR", "Senior citizen"],
  ["PWD", "Person with disability (PWD)"],
  ["PERSONAL", "Personal discount"],
];

export function PartIIISettings() {
  const { signatureStyle, discountRates, caseRates } = getSettings();
  return (
    <div className="space-y-5">
      <section className="panel">
        <ActionForm
          key={JSON.stringify({ signatureStyle, discountRates })}
          action={savePartIIISettings}
          label="Save settings"
          pendingLabel="Saving…"
        >
          <fieldset>
            <legend className="text-lg font-bold">How patients sign Part III-B</legend>
            <div className="mt-2 space-y-2">
              {Object.entries(STYLES).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="signatureStyle"
                    value={value}
                    defaultChecked={value === signatureStyle}
                    className="size-4 accent-link"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="my-6">
            <legend className="text-lg font-bold">Discount rates</legend>
            <p className="text-sm text-ink-soft">
              Percent of the actual charge. Clerks can change the computed amount on each claim.
            </p>
            <div className="mt-2 grid gap-4 sm:grid-cols-3">
              {RATES.map(([key, label]) => (
                <label key={key} className="text-sm font-medium">
                  {label} (%)
                  <input
                    type="number"
                    name={key}
                    min={0}
                    max={100}
                    step="0.01"
                    required
                    defaultValue={discountRates[key]}
                    className="field mt-1 font-normal"
                  />
                </label>
              ))}
            </div>
          </fieldset>
        </ActionForm>
      </section>

      <section className="panel">
        <h2 className="text-lg font-bold">Case rates</h2>
        <p className="mb-3 text-sm text-ink-soft">
          Sample amounts, not real PhilHealth rates. A claim gets its first case rate in full and half of
          its second.
        </p>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">ICD-10 or RVS</th>
                <th scope="col">Description</th>
                <th scope="col">Kind</th>
                <th scope="col" className="num">Hospital</th>
                <th scope="col" className="num">Professional fee</th>
                <th scope="col" className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {caseRates.map((rate) => (
                <tr key={rate.code}>
                  <td>{rate.code}</td>
                  <td>{rate.description}</td>
                  <td>{rate.kind === "MEDICAL" ? "Medical" : "Procedure"}</td>
                  <td className="num">{peso(rate.hci)}</td>
                  <td className="num">{peso(rate.pf)}</td>
                  <td className="num">{peso(rate.hci + rate.pf)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
