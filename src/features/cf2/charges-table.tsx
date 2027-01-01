import { totalsOf } from "@/lib/domain/part-iii-a";
import { peso } from "@/lib/domain/format";
import type { ChargeRow, PartIIIA } from "@/lib/domain/types";

function payers(row: ChargeRow): string {
  const names = [
    row.paidByMember && "Member/Patient",
    row.paidByHmo && "HMO",
    row.paidByOthers !== null && `Others (${row.paidByOthers || "not named"})`,
  ].filter(Boolean);
  return names.join(", ") || "—";
}

/** The Part III-A table of the form, with its computed columns. */
export function ChargesTable({ partIIIA, showPayers = true }: { partIIIA: PartIIIA; showPayers?: boolean }) {
  const totals = totalsOf(partIIIA);
  const rows = [
    { label: "Hospital (HCI) fees", row: partIIIA.hci, result: totals.hci },
    { label: "Professional fees", row: partIIIA.pf, result: totals.pf },
  ];
  return (
    <div className="overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Fees</th>
            <th scope="col" className="num">Actual charges</th>
            <th scope="col" className="num">After discount</th>
            <th scope="col" className="num">PhilHealth benefit</th>
            <th scope="col" className="num">Co-pay</th>
            {showPayers && <th scope="col">Paid by</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, row, result }) => (
            <tr key={label}>
              <th scope="row" className="border-b! border-rule!">{label}</th>
              <td className="num">{peso(row.actual)}</td>
              <td className="num">{peso(result.afterDiscount)}</td>
              <td className="num">{peso(row.benefit)}</td>
              <td className="num">{peso(result.coPay)}</td>
              {showPayers && <td>{result.coPay > 0 ? payers(row) : "—"}</td>}
            </tr>
          ))}
        </tbody>
        <tfoot className="font-semibold">
          <tr>
            <th scope="row" className="border-b-0!">Total</th>
            <td className="num">{peso(totals.grandTotalActual)}</td>
            <td />
            <td />
            <td className="num">{peso(totals.totalCoPay)}</td>
            {showPayers && <td />}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
