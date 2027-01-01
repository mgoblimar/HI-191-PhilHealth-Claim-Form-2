import { describe, expect, test } from "vitest";
import { validateConsent, type ConsentInput } from "./consent";

const base: ConsentInput = {
  signerType: "PATIENT",
  printedName: "ANA SAMPLE",
  thumbmarkUsed: false,
  assistingHciRep: "",
  relationship: null,
  relationshipOther: "",
  reason: null,
  reasonOther: "",
};
const representative: ConsentInput = {
  ...base,
  signerType: "REPRESENTATIVE",
  relationship: "SPOUSE",
  reason: "INCAPACITATED",
};

describe("validateConsent", () => {
  test("accepts a patient signing for themselves", () => {
    expect(validateConsent(base)).toBeNull();
  });

  test("requires a printed name", () => {
    expect(validateConsent({ ...base, printedName: " " })).toMatch(/name/i);
  });

  test("requires an assisting representative for a thumbmark", () => {
    expect(validateConsent({ ...base, thumbmarkUsed: true })).toMatch(/assist/i);
    expect(validateConsent({ ...base, thumbmarkUsed: true, assistingHciRep: "Nurse" })).toBeNull();
  });

  test("requires relationship and reason from a representative", () => {
    expect(validateConsent(representative)).toBeNull();
    expect(validateConsent({ ...representative, relationship: null })).toMatch(/relationship/i);
    expect(validateConsent({ ...representative, reason: null })).toMatch(/reason/i);
  });

  test("requires text for other relationships and reasons", () => {
    expect(validateConsent({ ...representative, relationship: "OTHERS" })).toMatch(/relationship/i);
    expect(validateConsent({ ...representative, reason: "OTHER" })).toMatch(/reason/i);
  });
});
