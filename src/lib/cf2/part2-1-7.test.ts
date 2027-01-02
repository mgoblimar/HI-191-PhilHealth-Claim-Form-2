import { describe, expect, test } from "vitest";
import { makePartII } from "@/test/factories";
import {
  composeWallDateTime,
  createEmptyPartII17Draft,
  normalizePartII17Draft,
  splitWallDateTime,
  validatePartII17Draft,
} from "./part2-1-7";
import { applyPartII17DraftToPartII, partII17DraftFromPartII } from "./part2-1-7-mapping";

describe("Part II items 1–7 date and time conversion", () => {
  test("splits and composes 24-hour Manila wall times and calendar + 12-hour CF2 fields", () => {
    const cases: [string, { date: string; hour: string; minute: string; period: "AM" | "PM" }][] = [
      ["2026-12-10T00:15", { date: "2026-12-10", hour: "12", minute: "15", period: "AM" }],
      ["2026-12-10T08:00", { date: "2026-12-10", hour: "08", minute: "00", period: "AM" }],
      ["2026-12-10T12:30", { date: "2026-12-10", hour: "12", minute: "30", period: "PM" }],
      ["2026-12-10T14:05", { date: "2026-12-10", hour: "02", minute: "05", period: "PM" }],
    ];

    for (const [wall, split] of cases) {
      expect(splitWallDateTime(wall)).toEqual(split);
      expect(composeWallDateTime(split)).toBe(wall);
    }
  });

  test("rejects invalid calendar dates and 12-hour times", () => {
    expect(composeWallDateTime({ date: "2026-02-29", hour: "09", minute: "00", period: "AM" })).toBeNull();
    expect(composeWallDateTime({ date: "2026-12-10", hour: "13", minute: "00", period: "PM" })).toBeNull();
    expect(composeWallDateTime({ date: "2026-12-10", hour: "00", minute: "00", period: "AM" })).toBeNull();
    expect(composeWallDateTime({ date: "2026-12-10", hour: "09", minute: "60", period: "AM" })).toBeNull();
  });
});

describe("Part II items 1–7 validation", () => {
  test("requires core fields and validates chronological order", () => {
    const draft = createEmptyPartII17Draft();
    const errors = validatePartII17Draft(draft).filter((i) => i.severity === "error");
    expect(errors.map((e) => e.path)).toEqual(
      expect.arrayContaining([
        "item2.referred",
        "item3.admitted.date",
        "item3.discharged.date",
        "item4.disposition",
        "item5.accommodation",
        "item6.admissionDiagnosis",
        "item7",
      ]),
    );
  });

  test("blocks discharge earlier than admission", () => {
    const draft = partII17DraftFromPartII(makePartII());
    draft.item3.discharged = { date: "2026-12-09", hour: "08", minute: "00", period: "AM" };
    const issues = validatePartII17Draft(draft);
    expect(issues.some((i) => i.path === "item3.discharged.date" && i.severity === "error")).toBe(true);
  });

  test("validates conditional fields for referral, expired, and transferred dispositions", () => {
    const draft = partII17DraftFromPartII(makePartII());
    draft.item2.referred = "YES";
    draft.item2.name = "";
    draft.item4.disposition = "EXPIRED";
    let issues = validatePartII17Draft(draft);
    expect(issues.some((i) => i.path === "item2.name" && i.severity === "error")).toBe(true);
    expect(issues.some((i) => i.path === "item4.expired.date" && i.severity === "error")).toBe(true);

    draft.item2.name = "MUNICIPAL HEALTH CENTER";
    draft.item4.disposition = "TRANSFERRED";
    issues = validatePartII17Draft(draft);
    expect(issues.some((i) => i.path === "item4.transfer.name" && i.severity === "error")).toBe(true);
    expect(issues.some((i) => i.path === "item4.transfer.reason" && i.severity === "error")).toBe(true);
  });

  test("validates procedure metadata and date format", () => {
    const draft = partII17DraftFromPartII(makePartII());
    draft.item7[0].procedures[0].rvsCode = "47562";
    draft.item7[0].procedures[0].dateOfProcedure = "2026-02-31";
    const issues = validatePartII17Draft(draft);
    expect(
      issues.some((i) => i.path === `item7.${draft.item7[0].id}.procedures.${draft.item7[0].procedures[0].id}.procedure`),
    ).toBe(true);
    expect(
      issues.some((i) => i.path === `item7.${draft.item7[0].id}.procedures.${draft.item7[0].procedures[0].id}.dateOfProcedure`),
    ).toBe(true);
  });
});

describe("Part II items 1–7 mapping and normalization", () => {
  test("round-trips items 1–7 while preserving items 8–10", () => {
    const initial = makePartII({
      specialConsiderations: ["HEMODIALYSIS"],
      firstCaseRate: "J18.9",
      secondCaseRate: "I10",
      professionals: [{ accreditationNo: "0000-0000001-1", name: "Dr. Sample", coPay: 500 }],
    });

    const draft = partII17DraftFromPartII(initial);
    draft.item2 = {
      referred: "YES",
      name: "CITY HOSPITAL",
      street: "12 RIZAL ST",
      city: "MANILA",
      province: "METRO MANILA",
      zipCode: "1000",
    };
    draft.item4.disposition = "TRANSFERRED";
    draft.item4.transfer = {
      name: "TERTIARY MEDICAL CENTER",
      street: "99 TAFT AVE",
      city: "MANILA",
      province: "METRO MANILA",
      zipCode: "1004",
      reason: "Needs ICU care",
    };
    draft.item7[0].procedures[0] = {
      id: "p1",
      procedure: "Appendectomy",
      rvsCode: "44950",
      dateOfProcedure: "2026-12-11",
      laterality: "RIGHT",
    };

    const saved = applyPartII17DraftToPartII(initial, normalizePartII17Draft(draft));
    expect(saved.referredBy).toBe("CITY HOSPITAL");
    expect(saved.referralDetails?.zipCode).toBe("1000");
    expect(saved.disposition).toBe("TRANSFERRED");
    expect(saved.transferDetails?.reason).toBe("Needs ICU care");
    expect(saved.dischargeDiagnoses[0].procedures?.[0]).toEqual({
      procedure: "Appendectomy",
      rvsCode: "44950",
      dateOfProcedure: "2026-12-11",
      laterality: "RIGHT",
    });
    expect(saved.dischargeDiagnoses[0].procedure).toBe("Appendectomy");
    expect(saved.dischargeDiagnoses[0].rvsCode).toBe("44950");

    // Items 8–10 remain intact
    expect(saved.specialConsiderations).toEqual(["HEMODIALYSIS"]);
    expect(saved.firstCaseRate).toBe("J18.9");
    expect(saved.secondCaseRate).toBe("I10");
    expect(saved.professionals).toEqual(initial.professionals);

    // Reloading produces the same draft values
    const reloaded = partII17DraftFromPartII(saved);
    expect(reloaded.item2.referred).toBe("YES");
    expect(reloaded.item4.disposition).toBe("TRANSFERRED");
    expect(reloaded.item7[0].procedures[0].laterality).toBe("RIGHT");
    expect(reloaded.item7[0].procedures[0].dateOfProcedure).toBe("2026-12-11");
  });

  test("unchanged seeded PartII stays deeply equal when saved without changes", () => {
    const initial = makePartII();
    const draft = partII17DraftFromPartII(initial);
    const saved = applyPartII17DraftToPartII(initial, draft);
    expect(saved).toEqual(initial);
  });
});
