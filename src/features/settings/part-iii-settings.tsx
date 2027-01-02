import { savePartIIISettings } from "@/app/actions/part-iii";
import { ActionForm } from "@/components/action-form";
import { getSettings } from "@/lib/data/part-iii";
import { peso } from "@/lib/domain/format";
import type { DiscountRates } from "@/lib/domain/types";

const RATES: [keyof DiscountRates, string][] = [
  ["SENIOR", "Senior citizen"],
  ["PWD", "Person with disability (PWD)"],
  ["PERSONAL", "Personal discount"],
];

export function PartIIISettings() {
  const { discountRates, caseRates } = getSettings();
  return (
    <div className="space-y-5">
      <section className="panel">
        <ActionForm
          key={JSON.stringify(discountRates)}
          action={savePartIIISettings}
          label="Save settings"
          pendingLabel="Saving…"
        >
          <fieldset className="mb-6">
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
