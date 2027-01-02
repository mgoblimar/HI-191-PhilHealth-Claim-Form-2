import { peso } from "./format";
import type {
  CaseRate,
  ChargeRow,
  ClaimProfessional,
  DiscountRates,
  DiscountType,
  PartII,
  PartIIIA,
} from "./types";

/** Largest value that fits the database column, Decimal(12,2). */
export const MAX_AMOUNT = 9_999_999_999.99;

type Row = Pick<ChargeRow, "actual" | "discount" | "benefit">;

/** Rounds to centavos. The epsilon keeps values such as 1.005 from rounding down. */
export function money(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function sumAmounts(amounts: number[]): number {
  return money(amounts.reduce((total, amount) => total + amount, 0));
}

/** Reads an amount typed by a person. Blank is 0; anything that is not a peso amount is null. */
export function parseAmount(text: string): number | null {
  const plain = text.replaceAll(",", "").trim();
  if (plain === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(plain)) return null;
  const amount = Number(plain);
  return amount <= MAX_AMOUNT ? amount : null;
}

export function computeRow(row: Row): { afterDiscount: number; coPay: number } {
  const afterDiscount = money(row.actual - row.discount);
  return { afterDiscount, coPay: money(Math.max(0, afterDiscount - row.benefit)) };
}

/**
 * Totals of Part III-A. Option 1 on the form means the benefit covers all
 * charges and nothing was bought outside; any co-pay or purchase makes it option 2.
 */
export function computePartIIIA(
  hci: Row,
  pf: Row,
  drugsOutside: number | null,
  diagnosticsOutside: number | null,
) {
  const hciResult = computeRow(hci);
  const pfResult = computeRow(pf);
  const isCovered =
    hciResult.coPay === 0 && pfResult.coPay === 0 && !drugsOutside && !diagnosticsOutside;
  return {
    hci: hciResult,
    pf: pfResult,
    grandTotalActual: money(hci.actual + pf.actual),
    totalCoPay: money(hciResult.coPay + pfResult.coPay),
    option: isCovered ? (1 as const) : (2 as const),
  };
}

export function totalsOf(partIIIA: PartIIIA) {
  return computePartIIIA(
    partIIIA.hci,
    partIIIA.pf,
    partIIIA.drugsOutside,
    partIIIA.diagnosticsOutside,
  );
}

/**
 * Shares of a second case rate, which is paid at 50%. Basis: PhilHealth Circular
 * 2013-0035, as summarized in the group's Part III spec.
 */
const SECOND_RATE_SHARES: Record<CaseRate["kind"], { hci: number; pf: number }> = {
  MEDICAL: { hci: 0.2, pf: 0.3 },
  PROCEDURE: { hci: 0.1, pf: 0.4 },
};

/** Part II item 9 is free text, so spaces and letter case are ignored. */
function findRate(rates: CaseRate[], code: string | null): CaseRate | undefined {
  const wanted = code?.trim().toUpperCase();
  return rates.find((rate) => rate.code === wanted);
}

export function computeBenefit(
  rates: CaseRate[],
  firstCode: string | null,
  secondCode: string | null,
): { hci: number; pf: number } {
  const first = findRate(rates, firstCode);
  const second = findRate(rates, secondCode);
  const shares = second && SECOND_RATE_SHARES[second.kind];
  const secondTotal = second ? second.hci + second.pf : 0;
  return {
    hci: money((first?.hci ?? 0) + secondTotal * (shares?.hci ?? 0)),
    pf: money((first?.pf ?? 0) + secondTotal * (shares?.pf ?? 0)),
  };
}

export function withBenefit(partIIIA: PartIIIA, partII: PartII, rates: CaseRate[]): PartIIIA {
  const benefit = computeBenefit(rates, partII.firstCaseRate, partII.secondCaseRate);
  return {
    ...partIIIA,
    hci: { ...partIIIA.hci, benefit: benefit.hci },
    pf: { ...partIIIA.pf, benefit: benefit.pf },
  };
}

export function suggestDiscount(actual: number, type: DiscountType, rates: DiscountRates): number {
  return type === "NONE" ? 0 : money((actual * rates[type]) / 100);
}

export type PartIIIAErrors = Partial<
  Record<
    | "total"
    | "pfLines"
    | "drugsOutside"
    | "diagnosticsOutside"
    | `${"hci" | "pf"}.${"discount" | "discountType" | "paidBy" | "paidByOthers"}`,
    string
  >
>;

function validateRow(key: "hci" | "pf", label: string, row: ChargeRow): PartIIIAErrors {
  const errors: PartIIIAErrors = {};
  if (row.discount > row.actual) {
    errors[`${key}.discount`] = `The ${label} discount is more than the actual charge.`;
  }
  if (row.discountType === "NONE" && row.discount > 0) {
    errors[`${key}.discountType`] = `Choose a discount type for the ${label}.`;
  }
  const hasPayer = row.paidByMember || row.paidByHmo || row.paidByOthers !== null;
  if (computeRow(row).coPay > 0 && !hasPayer) {
    errors[`${key}.paidBy`] = `Tick who pays the ${label} co-pay.`;
  }
  if (row.paidByOthers !== null && !row.paidByOthers.trim()) {
    errors[`${key}.paidByOthers`] = `Write who else pays the ${label} co-pay.`;
  }
  return errors;
}

/** Everything that must be fixed before the claim can go to the patient. */
export function validatePartIIIA(partIIIA: PartIIIA): PartIIIAErrors {
  const errors: PartIIIAErrors = {
    ...validateRow("hci", "hospital charges", partIIIA.hci),
    ...validateRow("pf", "professional fees", partIIIA.pf),
  };
  if (totalsOf(partIIIA).grandTotalActual <= 0) {
    errors.total = "Enter the charges from the Statement of Account.";
  }
  if (partIIIA.pfLines?.some((line) => line.amount > 0 && !line.doctor.trim())) {
    errors.pfLines = "Write the name of each doctor with a fee.";
  }
  if (partIIIA.drugsOutside === 0) {
    errors.drugsOutside = "Enter the amount spent on medicines and supplies, or tick None.";
  }
  if (partIIIA.diagnosticsOutside === 0) {
    errors.diagnosticsOutside = "Enter the amount spent on tests, or tick None.";
  }
  return errors;
}

/** Warns, but does not block, when item 10 of Part II disagrees with the computed co-pay. */
export function pfCoPayWarning(pfCoPay: number, professionals: ClaimProfessional[]): string | null {
  const declared = sumAmounts(professionals.map((doctor) => doctor.coPay ?? 0));
  if (declared === pfCoPay) return null;
  return `The professional fee co-pay here is ${peso(pfCoPay)}, but the doctors’ co-pays in Part II item 10 add up to ${peso(declared)}. Check which one is right.`;
}
