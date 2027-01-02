import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { ConsentInput } from "@/lib/domain/consent";
import type { Claim } from "@/lib/domain/types";
import { makePartII, makePartIIIA } from "@/test/factories";
import { MEMBERS, USERS } from "./accounts";
import { createClaim, getClaim, savePartII } from "./claims";
import {
  getSettings,
  markViewed,
  recordConsent,
  reportClaimProblem,
  savePartIIIA,
  signAsPatient,
  updateSettings,
} from "./part-iii";
import { readDb } from "./store";
import { readUpload } from "./uploads";

const [clerk, otherClerk, ana, ben, admin] = USERS;
const PNG = Buffer.from("89504e470d0a1a0a0000", "hex");
const PDF = Buffer.from("%PDF-1.7 sample");

const consent: ConsentInput = {
  signerType: "PATIENT",
  printedName: "ignored for patients",
  thumbmarkUsed: false,
  assistingHciRep: "",
  relationship: null,
  relationshipOther: "",
  reason: null,
  reasonOther: "",
};
const representative: ConsentInput = {
  ...consent,
  signerType: "REPRESENTATIVE",
  printedName: "LITO HALIMBAWA",
  relationship: "SPOUSE",
  reason: "INCAPACITATED",
};
const typed = { style: "TYPED" as const, typedName: "ANA SUBOK HALIMBAWA" };

const actions = () => readDb().auditLogs.map((log) => log.action);

/** J18.9 pays 10,500 to the hospital and 4,500 to doctors in the sample rates. */
const charges = makePartIIIA({
  hci: { ...makePartIIIA().hci, actual: 12000, benefit: 999999, paidByMember: true },
  pf: { ...makePartIIIA().pf, actual: 4500 },
});

function draft(): Claim {
  const claim = createClaim(clerk, MEMBERS[0].id);
  return savePartII(clerk, claim.id, claim.version, makePartII());
}

function pending(): Claim {
  const claim = draft();
  return savePartIIIA(clerk, claim.id, claim.version, charges, { send: true });
}

beforeEach(() => {
  process.env.MOCK_DATA_DIR = mkdtempSync(path.join(tmpdir(), "cf2-"));
});
afterEach(() => {
  rmSync(process.env.MOCK_DATA_DIR!, { recursive: true });
  delete process.env.MOCK_DATA_DIR;
});

describe("saving Part III-A", () => {
  test("takes the benefit from the case rates, not from the form", () => {
    expect(pending().partIIIA?.hci.benefit).toBe(10500);
  });

  test("adds up the breakdown instead of trusting the total", () => {
    const claim = draft();
    const hciBreakdown = {
      roomAndBoard: 100,
      drugsAndMedicines: 20,
      laboratoryAndDiagnostic: 3,
      operatingRoom: 0,
      supplies: 0,
      others: 0.5,
    };
    const pfLines = [
      { doctor: "A", amount: 10 },
      { doctor: "B", amount: 5 },
    ];
    const saved = savePartIIIA(
      clerk,
      claim.id,
      claim.version,
      { ...charges, hciBreakdown, pfLines },
      { send: false },
    );
    expect(saved.partIIIA?.hci.actual).toBe(123.5);
    expect(saved.partIIIA?.pf.actual).toBe(15);
  });

  test("drops the payer when there is no co-pay", () => {
    const claim = draft();
    const covered = { ...charges, hci: { ...charges.hci, actual: 100 } };
    const saved = savePartIIIA(clerk, claim.id, claim.version, covered, { send: false });
    expect(saved.partIIIA?.hci.paidByMember).toBe(false);
  });

  test("saves an unfinished draft but refuses to send it", () => {
    const claim = draft();
    const unfinished = { ...charges, hci: { ...charges.hci, paidByMember: false } };
    expect(() =>
      savePartIIIA(clerk, claim.id, claim.version, unfinished, { send: true }),
    ).toThrow(/who pays/i);
    expect(getClaim(clerk, claim.id)?.partIIIA).toBeNull();
    expect(savePartIIIA(clerk, claim.id, claim.version, unfinished, { send: false }).status).toBe("DRAFT");
  });

  test("updates the benefit when the case rate in Part II changes", () => {
    const claim = pending();
    const edited = savePartII(clerk, claim.id, claim.version, makePartII({ firstCaseRate: "I10" }));
    expect(edited.partIIIA?.hci.benefit).toBe(6300);
    expect(edited.status).toBe("DRAFT");
  });

  test("editing after signing clears the signature and logs it", () => {
    const claim = pending();
    const signed = signAsPatient(ana, claim.id, claim.version, consent, typed);
    const edited = savePartIIIA(
      clerk,
      claim.id,
      signed.version,
      { ...charges, drugsOutside: 50 },
      { send: false },
    );
    expect(edited).toMatchObject({ status: "DRAFT", partIIIB: null });
    expect(actions().slice(-2)).toEqual(["CLAIM_EDITED", "SIGNATURE_CLEARED_BY_EDIT"]);
  });

  test("can send an edited signed claim again in one step", () => {
    const claim = pending();
    const signed = signAsPatient(ana, claim.id, claim.version, consent, typed);
    const changed = { ...charges, drugsOutside: 50 };
    const sent = savePartIIIA(clerk, claim.id, signed.version, changed, { send: true });
    expect(sent).toMatchObject({ status: "PENDING_PATIENT_SIGNATURE", partIIIB: null });
  });
});

describe("signing in the portal", () => {
  test("signs with the member's own name and logs it", () => {
    const claim = pending();
    const signed = signAsPatient(ana, claim.id, claim.version, consent, typed);
    expect(signed.status).toBe("SIGNED");
    expect(signed.partIIIB).toMatchObject({
      printedName: "ANA SUBOK HALIMBAWA",
      method: "PORTAL_ESIGN",
      signatureStyle: "TYPED",
      signedByUserId: ana.id,
    });
    expect(actions().at(-1)).toBe("PATIENT_SIGNED_III_B");
  });

  test("another patient cannot sign or report the claim", () => {
    const claim = pending();
    expect(() => signAsPatient(ben, claim.id, claim.version, consent, typed)).toThrow();
    expect(() => reportClaimProblem(ben, claim.id, claim.version, ["HCI_CHARGES"], "x")).toThrow();
  });

  test("a clerk cannot sign as the patient", () => {
    const claim = pending();
    expect(() => signAsPatient(clerk, claim.id, claim.version, consent, typed)).toThrow();
  });

  test("refuses a typed name that does not match", () => {
    const claim = pending();
    const wrong = { ...typed, typedName: "Someone Else" };
    expect(() => signAsPatient(ana, claim.id, claim.version, consent, wrong)).toThrow(/exactly/i);
  });

  test("refuses the style that Settings has not chosen", () => {
    const claim = pending();
    const pad = { style: "PAD" as const, image: PNG };
    expect(() => signAsPatient(ana, claim.id, claim.version, consent, pad)).toThrow(/reload/i);
  });

  test("stores a drawn signature when the pad is switched on", () => {
    updateSettings(admin, { signatureStyle: "PAD" });
    const claim = pending();
    const pad = { style: "PAD" as const, image: PNG };
    const signed = signAsPatient(ana, claim.id, claim.version, consent, pad);
    expect(readUpload(signed.partIIIB!.signatureFile!)?.bytes).toEqual(PNG);
  });

  test("needs no written signature when a thumbmark is used", () => {
    const claim = pending();
    const thumbmark = { ...consent, thumbmarkUsed: true, assistingHciRep: "Nurse Sample" };
    const signed = signAsPatient(ana, claim.id, claim.version, thumbmark, null);
    expect(signed.partIIIB).toMatchObject({ thumbmarkUsed: true, signatureStyle: null });
    const again = pending();
    expect(() => signAsPatient(ana, again.id, again.version, consent, null)).toThrow(/signature/i);
  });

  test("refuses to sign a version the patient did not review", () => {
    const claim = pending();
    expect(() => signAsPatient(ana, claim.id, claim.version - 1, consent, typed)).toThrow(/changed/i);
  });
});

describe("reporting a problem", () => {
  test("keeps the marked parts and the note for the clerk", () => {
    const claim = pending();
    reportClaimProblem(ana, claim.id, claim.version, ["HCI_CHARGES"], "  Room was 2 days ");
    expect(getClaim(clerk, claim.id)).toMatchObject({
      status: "NEEDS_CORRECTION",
      correction: { parts: ["HCI_CHARGES"], note: "Room was 2 days" },
    });
  });

  test("requires a part and a note", () => {
    const claim = pending();
    expect(() => reportClaimProblem(ana, claim.id, claim.version, [], "x")).toThrow(/part/i);
    expect(() => reportClaimProblem(ana, claim.id, claim.version, ["DISCOUNT"], " ")).toThrow(/note|what/i);
  });
});

describe("clerk fallback", () => {
  test("records an authorized representative", () => {
    const claim = pending();
    const signed = recordConsent(clerk, claim.id, claim.version, representative, null);
    expect(signed.partIIIB).toMatchObject({ method: "CLERK_MANUAL", printedName: "LITO HALIMBAWA" });
    expect(actions().at(-1)).toBe("CONSENT_RECORDED_BY_CLERK");
  });

  test("only a representative can be recorded without a scan", () => {
    const claim = pending();
    expect(() => recordConsent(clerk, claim.id, claim.version, consent, null)).toThrow(/representative/i);
  });

  test("stores an uploaded consent scan", () => {
    const claim = pending();
    const signed = recordConsent(clerk, claim.id, claim.version, consent, PDF);
    expect(signed.partIIIB?.method).toBe("CLERK_UPLOAD");
    expect(readUpload(signed.partIIIB!.consentScan!)?.contentType).toBe("application/pdf");
    expect(actions().at(-1)).toBe("CONSENT_UPLOADED_BY_CLERK");
  });

  test("refuses a file that is not a PDF, JPG or PNG", () => {
    const claim = pending();
    const html = Buffer.from("<script>alert(1)</script>");
    expect(() => recordConsent(clerk, claim.id, claim.version, consent, html)).toThrow(/PDF/);
  });

  test("another facility's clerk cannot record consent", () => {
    const claim = pending();
    expect(() => recordConsent(otherClerk, claim.id, claim.version, representative, null)).toThrow();
  });
});

describe("other rules", () => {
  test("logs the first view of each version once", () => {
    const claim = pending();
    markViewed(ana, claim.id);
    markViewed(ana, claim.id);
    expect(actions().filter((action) => action === "CLAIM_VIEWED_BY_PATIENT")).toHaveLength(1);
  });

  test("only an administrator can change settings", () => {
    const discountRates = { SENIOR: 25, PWD: 20, PERSONAL: 5 };
    expect(() => updateSettings(clerk, { discountRates })).toThrow();
    updateSettings(admin, { discountRates });
    expect(getSettings().discountRates).toEqual(discountRates);
  });

  test("a file name cannot reach outside the upload folder", () => {
    expect(readUpload("../db.json")).toBeNull();
  });
});
