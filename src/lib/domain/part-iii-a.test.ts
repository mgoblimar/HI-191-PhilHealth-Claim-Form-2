import { describe, expect, test } from "vitest";
import { makePartIIIA } from "@/test/factories";
import {
  computeBenefit,
  computePartIIIA,
  computeRow,
  parseAmount,
  pfCoPayWarning,
  suggestDiscount,
  sumAmounts,
  validatePartIIIA,
} from "./part-iii-a";
import type { CaseRate, ChargeRow } from "./types";

const row = (actual: number, discount: number, benefit: number) => ({ actual, discount, benefit });
const RATES: CaseRate[] = [
  { code: "J18.9", description: "", kind: "MEDICAL", hci: 10500, pf: 4500 },
  { code: "I10", description: "", kind: "MEDICAL", hci: 7000, pf: 3000 },
  { code: "66983", description: "", kind: "PROCEDURE", hci: 12000, pf: 8000 },
];

describe("computeRow", () => {
  test("takes the discount off before the benefit", () => {
    expect(computeRow(row(20000, 4000, 10500))).toEqual({ afterDiscount: 16000, coPay: 5500 });
  });

  test("never gives a negative co-pay", () => {
    expect(computeRow(row(5000, 0, 10500)).coPay).toBe(0);
  });

  test("rounds to centavos", () => {
    expect(computeRow(row(0.3, 0.1, 0)).afterDiscount).toBe(0.2);
  });
});

describe("computePartIIIA", () => {
  test("is option 1 when the benefit covers both rows and nothing was bought outside", () => {
    const result = computePartIIIA(row(10000, 0, 10500), row(4500, 0, 4500), null, null);
    expect(result).toMatchObject({ option: 1, grandTotalActual: 14500, totalCoPay: 0 });
  });

  test("is option 2 when only the hospital row has a co-pay", () => {
    const result = computePartIIIA(row(10600, 0, 10500), row(4500, 0, 4500), null, null);
    expect(result).toMatchObject({ option: 2, totalCoPay: 100 });
  });

  test("is option 2 when only the professional fee row has a co-pay", () => {
    expect(computePartIIIA(row(1, 0, 1), row(2, 0, 1), null, null).option).toBe(2);
  });

  test.each([
    ["medicines", 500, null],
    ["tests", null, 500],
  ])("is option 2 when only %s were bought outside", (_name, drugs, diagnostics) => {
    expect(computePartIIIA(row(1, 0, 1), row(1, 0, 1), drugs, diagnostics).option).toBe(2);
  });

  test("a senior discount can remove the co-pay", () => {
    expect(computePartIIIA(row(12500, 2500, 10000), row(5000, 1000, 4000), null, null)).toMatchObject({
      option: 1,
      totalCoPay: 0,
      grandTotalActual: 17500,
    });
  });
});

describe("computeBenefit", () => {
  test("pays the first case rate in full", () => {
    expect(computeBenefit(RATES, "J18.9", null)).toEqual({ hci: 10500, pf: 4500 });
  });

  test("adds half of a second medical rate, split 20% hospital and 30% doctors", () => {
    expect(computeBenefit(RATES, "J18.9", "I10")).toEqual({ hci: 12500, pf: 7500 });
  });

  test("adds half of a second procedure rate, split 10% hospital and 40% doctors", () => {
    expect(computeBenefit(RATES, "J18.9", "66983")).toEqual({ hci: 12500, pf: 12500 });
  });

  test("gives no benefit for a code that is not in the table", () => {
    expect(computeBenefit(RATES, "Z99", null)).toEqual({ hci: 0, pf: 0 });
  });
});

describe("amounts", () => {
  test("suggests the discount from the rate in Settings", () => {
    const rates = { SENIOR: 20, PWD: 20, PERSONAL: 5 };
    expect(suggestDiscount(1234.56, "SENIOR", rates)).toBe(246.91);
    expect(suggestDiscount(1000, "PERSONAL", rates)).toBe(50);
    expect(suggestDiscount(1000, "NONE", rates)).toBe(0);
  });

  test("adds amounts without floating point leftovers", () => {
    expect(sumAmounts([0.1, 0.2])).toBe(0.3);
  });

  test.each([
    ["1,250.50", 1250.5],
    ["", 0],
    [" 300 ", 300],
    ["-5", null],
    ["1.234", null],
    ["abc", null],
    ["99999999999", null],
  ])("reads %j as %j", (text, expected) => {
    expect(parseAmount(text)).toBe(expected);
  });
});

describe("validatePartIIIA", () => {
  const withHci = (patch: Partial<ChargeRow>) => {
    const base = makePartIIIA();
    return makePartIIIA({ hci: { ...base.hci, ...patch } });
  };

  test("accepts charges the benefit covers", () => {
    expect(validatePartIIIA(makePartIIIA())).toEqual({});
  });

  test("requires some charges", () => {
    const base = makePartIIIA();
    const empty = { ...base.hci, actual: 0 };
    expect(validatePartIIIA({ ...base, hci: empty, pf: empty })).toHaveProperty("total");
  });

  test("refuses a discount above the charge", () => {
    expect(validatePartIIIA(withHci({ discountType: "SENIOR", discount: 10001 }))).toHaveProperty(
      "hci.discount",
    );
  });

  test("requires a discount type when there is a discount", () => {
    expect(validatePartIIIA(withHci({ discount: 100 }))).toHaveProperty("hci.discountType");
  });

  test("requires a payer for each row that has a co-pay", () => {
    const errors = validatePartIIIA(withHci({ actual: 12000 }));
    expect(errors).toHaveProperty("hci.paidBy");
    expect(errors).not.toHaveProperty("pf.paidBy");
    expect(validatePartIIIA(withHci({ actual: 12000, paidByHmo: true }))).toEqual({});
  });

  test("requires text when Others is ticked", () => {
    expect(validatePartIIIA(withHci({ actual: 12000, paidByOthers: " " }))).toHaveProperty(
      "hci.paidByOthers",
    );
    expect(validatePartIIIA(withHci({ actual: 12000, paidByOthers: "PCSO" }))).toEqual({});
  });

  test("requires an amount when None is not ticked", () => {
    expect(validatePartIIIA(makePartIIIA({ drugsOutside: 0 }))).toHaveProperty("drugsOutside");
    expect(validatePartIIIA(makePartIIIA({ drugsOutside: 1 }))).toEqual({});
  });

  test("requires a name for each doctor with a fee", () => {
    const pfLines = [{ doctor: "", amount: 10000 }];
    expect(validatePartIIIA(makePartIIIA({ pfLines }))).toHaveProperty("pfLines");
  });
});

describe("pfCoPayWarning", () => {
  const doctors = [
    { accreditationNo: "1", name: "A", coPay: 1500 },
    { accreditationNo: "2", name: "B", coPay: 500 },
    { accreditationNo: "3", name: "C", coPay: null },
  ];

  test("says nothing when the item 10 co-pays add up to the computed one", () => {
    expect(pfCoPayWarning(2000, doctors)).toBeNull();
  });

  test("warns with both amounts when they differ", () => {
    expect(pfCoPayWarning(2500, doctors)).toMatch(/₱2,500\.00.*₱2,000\.00/);
  });
});

test("finds a case rate however the clerk typed the code", () => {
  const rates = [{ code: "J18.9", description: "Pneumonia", kind: "MEDICAL" as const, hci: 10500, pf: 4500 }];
  expect(computeBenefit(rates, " j18.9 ", null)).toEqual({ hci: 10500, pf: 4500 });
});
