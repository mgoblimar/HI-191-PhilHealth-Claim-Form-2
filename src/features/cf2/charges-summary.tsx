import { Notice } from "@/components/ui";
import { peso } from "@/lib/domain/format";
import { totalsOf } from "@/lib/domain/part-iii-a";
import type { PartIIIA } from "@/lib/domain/types";
import { ChargesTable } from "./charges-table";

const outsideText = (amount: number | null) => (amount === null ? "None" : peso(amount));

/** Read-only Part III-A for the clerk's view and the patient's review. */
export function ChargesSummary({ partIIIA, forPatient = false }: { partIIIA: PartIIIA | null; forPatient?: boolean }) {
  return (
    <section className="panel">
      <h2 className="mb-3 text-lg font-bold">Part III-A: Charges</h2>
      {!partIIIA ? (
        <p>No charges yet.</p>
      ) : (
        <>
          <ChargesTable partIIIA={partIIIA} />
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-ink-soft">Medicines and supplies bought outside the hospital charges</dt>
              <dd className="font-medium">{outsideText(partIIIA.drugsOutside)}</dd>
            </div>
            <div>
              <dt className="text-ink-soft">Tests paid outside the hospital charges</dt>
              <dd className="font-medium">{outsideText(partIIIA.diagnosticsOutside)}</dd>
            </div>
          </dl>
          {forPatient && (
            <div className="mt-5">
              <Notice>
                <p className="flex flex-wrap items-baseline justify-between gap-x-6">
                  <span className="text-lg font-semibold">Amount you will pay:</span>
                  <strong className="font-display text-3xl">{peso(totalsOf(partIIIA).totalCoPay)}</strong>
                </p>
                <p className="text-sm">
                  This is the co-pay left after the discount and the PhilHealth benefit. If “Paid by” lists
                  an HMO or others, they cover their share of it.
                </p>
              </Notice>
            </div>
          )}
        </>
      )}
    </section>
  );
}
