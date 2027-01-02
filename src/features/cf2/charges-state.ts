import { parseAmount, suggestDiscount, sumAmounts } from "@/lib/domain/part-iii-a";
import type {
  ChargeRow,
  ClaimProfessional,
  DiscountRates,
  DiscountType,
  HciBreakdown,
  PartIIIA,
} from "@/lib/domain/types";

// What the clerk has typed so far. Amounts stay as text until they are read,
// so a half-typed number is never lost or reformatted.

export const HCI_LINES: { key: keyof HciBreakdown; label: string }[] = [
  { key: "roomAndBoard", label: "Room and board" },
  { key: "drugsAndMedicines", label: "Drugs and medicines" },
  { key: "laboratoryAndDiagnostic", label: "Laboratory and diagnostic" },
  { key: "operatingRoom", label: "Operating room" },
  { key: "supplies", label: "Supplies" },
  { key: "others", label: "Others" },
];

export interface RowState {
  hasBreakdown: boolean;
  totalText: string;
  discountType: DiscountType;
  /** Null while the discount follows the rate in Settings. */
  discountText: string | null;
  paidByMember: boolean;
  paidByHmo: boolean;
  paidByOthers: string | null;
}

export interface ChargesState {
  hci: RowState;
  pf: RowState;
  hciLines: Record<keyof HciBreakdown, string>;
  pfLines: { id: number; doctor: string; amount: string }[];
  /** Null means "None". */
  drugsOutside: string | null;
  diagnosticsOutside: string | null;
}

export type RowKey = "hci" | "pf";

const toText = (amount: number) => (amount === 0 ? "" : amount.toFixed(2));

function initialRow(row: ChargeRow | undefined, hasBreakdown: boolean, rates: DiscountRates): RowState {
  const followsRate = !row || row.discount === suggestDiscount(row.actual, row.discountType, rates);
  return {
    hasBreakdown,
    totalText: toText(row?.actual ?? 0),
    discountType: row?.discountType ?? "NONE",
    discountText: followsRate ? null : row.discount.toFixed(2),
    paidByMember: row?.paidByMember ?? false,
    paidByHmo: row?.paidByHmo ?? false,
    paidByOthers: row?.paidByOthers ?? null,
  };
}

export function initialState(
  saved: PartIIIA | null,
  professionals: ClaimProfessional[],
  rates: DiscountRates,
): ChargesState {
  const savedLines = saved?.pfLines ?? professionals.map(({ name }) => ({ doctor: name, amount: 0 }));
  const lines = savedLines.length > 0 ? savedLines : [{ doctor: "", amount: 0 }];
  return {
    hci: initialRow(saved?.hci, !saved || saved.hciBreakdown !== null, rates),
    pf: initialRow(saved?.pf, !saved || saved.pfLines !== null, rates),
    hciLines: Object.fromEntries(
      HCI_LINES.map(({ key }) => [key, toText(saved?.hciBreakdown?.[key] ?? 0)]),
    ) as ChargesState["hciLines"],
    pfLines: lines.map((line, id) => ({ id, doctor: line.doctor, amount: toText(line.amount) })),
    drugsOutside: saved?.drugsOutside == null ? null : toText(saved.drugsOutside),
    diagnosticsOutside: saved?.diagnosticsOutside == null ? null : toText(saved.diagnosticsOutside),
  };
}

function lineTexts(state: ChargesState, key: RowKey): string[] {
  return key === "hci" ? Object.values(state.hciLines) : state.pfLines.map((line) => line.amount);
}

/** Actual charge of a row: the sum of its lines, or the typed total. Unreadable amounts count as 0. */
export function actualOf(state: ChargesState, key: RowKey): number {
  const row = state[key];
  const texts = row.hasBreakdown ? lineTexts(state, key) : [row.totalText];
  return sumAmounts(texts.map((text) => parseAmount(text) ?? 0));
}

export function discountOf(state: ChargesState, key: RowKey, rates: DiscountRates): number {
  const { discountType, discountText } = state[key];
  if (discountText !== null) return parseAmount(discountText) ?? 0;
  return suggestDiscount(actualOf(state, key), discountType, rates);
}

export function hasUnreadableAmount(state: ChargesState): boolean {
  const texts = (["hci", "pf"] as const).flatMap((key) => [
    ...(state[key].hasBreakdown ? lineTexts(state, key) : [state[key].totalText]),
    state[key].discountText ?? "",
  ]);
  return [...texts, state.drugsOutside ?? "", state.diagnosticsOutside ?? ""].some(
    (text) => parseAmount(text) === null,
  );
}

const outside = (text: string | null) => (text === null ? null : (parseAmount(text) ?? 0));

export function toPartIIIA(
  state: ChargesState,
  benefit: Record<RowKey, number>,
  rates: DiscountRates,
): PartIIIA {
  const row = (key: RowKey): ChargeRow => ({
    actual: actualOf(state, key),
    discountType: state[key].discountType,
    discount: discountOf(state, key, rates),
    benefit: benefit[key],
    paidByMember: state[key].paidByMember,
    paidByHmo: state[key].paidByHmo,
    paidByOthers: state[key].paidByOthers,
  });
  const breakdown = Object.fromEntries(
    HCI_LINES.map(({ key }) => [key, parseAmount(state.hciLines[key]) ?? 0]),
  ) as unknown as HciBreakdown;
  return {
    hciBreakdown: state.hci.hasBreakdown ? breakdown : null,
    pfLines: state.pf.hasBreakdown
      ? state.pfLines
          .map((line) => ({ doctor: line.doctor.trim(), amount: parseAmount(line.amount) ?? 0 }))
          .filter((line) => line.doctor || line.amount > 0)
      : null,
    hci: row("hci"),
    pf: row("pf"),
    drugsOutside: outside(state.drugsOutside),
    diagnosticsOutside: outside(state.diagnosticsOutside),
  };
}
