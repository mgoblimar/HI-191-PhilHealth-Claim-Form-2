import { describe, expect, test } from "vitest";
import { makeClaim, makePartII, makePartIIIA, makePartIIIB } from "@/test/factories";
import {
  claimsByMonth,
  claimsToCsv,
  chargesBy,
  countPackages,
  filterClaims,
  filingDeadlines,
  summarize,
  topDiagnoses,
  turnaround,
  type ReportFilters,
} from "./reports";

const ALL: ReportFilters = { basis: "DISCHARGE", from: null, to: null, status: null, facilityId: null };
const discharged = (date: string, patch = {}) =>
  makeClaim({
    partII: makePartII({ admittedAt: "2026-12-01T08:00", dischargedAt: `${date}T10:00` }),
    ...patch,
  });
const coPayCharges = makePartIIIA({
  hci: { ...makePartIIIA().hci, actual: 12000, benefit: 10000, paidByMember: true },
});

describe("filterClaims", () => {
  test("includes both ends of the date range", () => {
    const claims = ["2026-12-01", "2026-12-15", "2026-12-31"].map((d) => discharged(d));
    const result = filterClaims(claims, { ...ALL, from: "2026-12-01", to: "2026-12-15" });
    expect(result).toEqual(claims.slice(0, 2));
  });

  test("uses the Manila date of submission", () => {
    // 17:00 UTC on Dec 31 is already Jan 1 in Manila.
    const claim = makeClaim({ status: "SUBMITTED", submittedAt: "2026-12-31T17:00:00.000Z" });
    const filters = { ...ALL, basis: "SUBMITTED" as const, from: "2027-01-01" };
    expect(filterClaims([claim], filters)).toEqual([claim]);
  });

  test("leaves out claims without the chosen date once a range is set", () => {
    const claim = makeClaim();
    expect(filterClaims([claim], { ...ALL, basis: "SUBMITTED" })).toEqual([claim]);
    expect(filterClaims([claim], { ...ALL, basis: "SUBMITTED", from: "2026-01-01" })).toEqual([]);
  });

  test("filters by status and facility", () => {
    const claims = [makeClaim(), makeClaim({ status: "SIGNED", facilityId: "F2" })];
    expect(filterClaims(claims, { ...ALL, status: "SIGNED" })).toEqual([claims[1]]);
    expect(filterClaims(claims, { ...ALL, facilityId: "F1" })).toEqual([claims[0]]);
  });
});

describe("summaries", () => {
  test("adds up charges, benefit and co-pay", () => {
    const summary = summarize([makeClaim({ partIIIA: coPayCharges }), makeClaim({ partIIIA: null })]);
    expect(summary).toMatchObject({ total: 2, actual: 22000, benefit: 20000, coPay: 2000 });
  });

  test("counts only the benefit that was used", () => {
    const partIIIA = makePartIIIA({ hci: { ...makePartIIIA().hci, actual: 6000, benefit: 10000 } });
    expect(summarize([makeClaim({ partIIIA })]).benefit).toBe(16000);
  });

  test("averages the length of stay in days, skipping claims without dates", () => {
    const unknown = makeClaim({ partII: makePartII({ admittedAt: null }) });
    expect(summarize([makeClaim(), unknown]).averageStay).toBe(4);
    expect(summarize([unknown]).averageStay).toBeNull();
  });

  test("groups by month, including months without claims", () => {
    const claims = [discharged("2026-10-03"), discharged("2026-12-03", { status: "SIGNED" })];
    const months = claimsByMonth(claims, "DISCHARGE");
    expect(months.map((m) => m.month)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(months[2].counts.SIGNED).toBe(1);
  });

  test("groups charges by any key", () => {
    const claims = [makeClaim({ partIIIA: coPayCharges }), makeClaim({ facilityId: "F2" })];
    expect(chargesBy(claims, (c) => c.facilityId)).toEqual([
      { key: "F1", actual: 22000, benefit: 20000, coPay: 2000 },
      { key: "F2", actual: 20000, benefit: 20000, coPay: 0 },
    ]);
  });

  test("ranks diagnoses by the number of claims and keeps ten", () => {
    const codes = ["A09", "A09", ...Array.from({ length: 12 }, (_, i) => `B${i}`)];
    const claims = codes.map((icd10) =>
      makeClaim({
        partII: makePartII({
          dischargeDiagnoses: [{ description: icd10, icd10, procedure: "", rvsCode: "" }],
        }),
      }),
    );
    const top = topDiagnoses(claims);
    expect(top).toHaveLength(10);
    expect(top[0]).toEqual({ icd10: "A09", description: "A09", count: 2 });
  });

  test("counts packages", () => {
    const partII = makePartII({ specialConsiderations: ["MCP", "TB_DOTS"] });
    expect(countPackages([makeClaim({ partII })])).toMatchObject({ MCP: 1, TB_DOTS: 1, HIV_AIDS: 0 });
  });
});

describe("filingDeadlines", () => {
  const today = "2027-01-01";

  test("lists unsubmitted claims, oldest discharge first", () => {
    const claims = [
      discharged("2026-12-30", { id: 1 }),
      discharged("2026-11-01", { id: 2 }),
      discharged("2026-10-01", { id: 3, status: "SUBMITTED" }),
    ];
    expect(filingDeadlines(claims, today).map((d) => d.claim.id)).toEqual([2, 1]);
  });

  test.each([
    ["2026-11-18", 44, "OK"],
    ["2026-11-17", 45, "NEAR"],
    ["2026-11-02", 60, "NEAR"],
    ["2026-11-01", 61, "LATE"],
  ])("a discharge on %s is %i days ago: %s", (date, days, flag) => {
    expect(filingDeadlines([discharged(date)], today)[0]).toMatchObject({ days, flag });
  });
});

describe("turnaround", () => {
  test("averages days to submission and days waiting for the signature", () => {
    const claim = makeClaim({
      sentAt: "2026-12-16T02:00:00.000Z",
      partIIIB: makePartIIIB({ signedAt: "2026-12-18T02:00:00.000Z" }),
      submittedAt: "2026-12-24T02:00:00.000Z",
    });
    expect(turnaround([claim, makeClaim()])).toEqual({ toSubmission: 10, toSignature: 2 });
  });

  test("gives nothing when no claim has gone that far", () => {
    expect(turnaround([makeClaim()])).toEqual({ toSubmission: null, toSignature: null });
  });
});

describe("claimsToCsv", () => {
  const names = { facility: () => 'Hospital "A", Inc.', patient: () => "=HYPERLINK(1)" };

  test("quotes text and disarms spreadsheet formulas", () => {
    const [header, line] = claimsToCsv([makeClaim()], names).split("\r\n");
    expect(header).toMatch(/^Series no\.,Facility,Patient,/);
    expect(line).toContain('"Hospital ""A"", Inc."');
    expect(line).toContain("'=HYPERLINK(1)");
  });

  test("leaves out the patient column when names are not allowed", () => {
    expect(claimsToCsv([makeClaim()], { ...names, patient: null })).not.toMatch(/Patient,/);
  });
});

test("keeps diagnoses without an ICD-10 code apart", () => {
  const diagnosis = (description: string) => ({ description, icd10: "", procedure: "", rvsCode: "" });
  const claims = ["Fever", "Cough", "Cough"].map((description) =>
    makeClaim({ partII: makePartII({ dischargeDiagnoses: [diagnosis(description)] }) }),
  );
  expect(topDiagnoses(claims)).toEqual([
    { icd10: "", description: "Cough", count: 2 },
    { icd10: "", description: "Fever", count: 1 },
  ]);
});
