import { describe, expect, test } from "vitest";
import { makeClaim, makePartII, makePartIIIA, makePartIIIB, NOW } from "@/test/factories";
import type { ClaimStatus } from "./types";
import {
  approveClaim,
  editClaim,
  reportProblem,
  sendToPatient,
  signClaim,
  submitClaim,
  WorkflowError,
} from "./workflow";

const LATER = "2027-01-02T02:00:00.000Z";
const correction = { parts: ["HCI_CHARGES" as const], note: "Room is wrong", reportedAt: NOW };

describe("forward path", () => {
  test("moves a draft through every status to submitted", () => {
    const sent = sendToPatient(makeClaim(), NOW);
    const signed = signClaim(sent, makePartIIIB(), NOW);
    const approved = approveClaim(signed, NOW);
    const submitted = submitClaim(approved, LATER);

    expect([sent, signed, approved, submitted].map((c) => c.status)).toEqual([
      "PENDING_PATIENT_SIGNATURE",
      "SIGNED",
      "APPROVED",
      "SUBMITTED",
    ]);
    expect(submitted.submittedAt).toBe(LATER);
  });

  test("raises the version on every change", () => {
    expect(sendToPatient(makeClaim({ version: 4 }), NOW).version).toBe(5);
  });

  test("sending clears an old correction and tells the patient", () => {
    const sent = sendToPatient(makeClaim({ correction }), NOW);

    expect(sent.correction).toBeNull();
    expect(sent.patientNotice?.message).toMatch(/ready for your signature/i);
  });

  test("signing clears the patient notice", () => {
    const sent = sendToPatient(makeClaim(), NOW);
    expect(signClaim(sent, makePartIIIB(), NOW).patientNotice).toBeNull();
  });

  test.each<[string, ClaimStatus, (c: ReturnType<typeof makeClaim>) => unknown]>([
    ["send", "SIGNED", (c) => sendToPatient(c, NOW)],
    ["sign", "DRAFT", (c) => signClaim(c, makePartIIIB(), NOW)],
    ["sign", "NEEDS_CORRECTION", (c) => signClaim(c, makePartIIIB(), NOW)],
    ["approve", "PENDING_PATIENT_SIGNATURE", (c) => approveClaim(c, NOW)],
    ["submit", "SIGNED", (c) => submitClaim(c, NOW)],
    ["report", "SIGNED", (c) => reportProblem(c, correction, NOW)],
  ])("refuses to %s a %s claim", (_name, status, act) => {
    expect(() => act(makeClaim({ status }))).toThrow(WorkflowError);
  });

  test("refuses to send a claim without Part III-A", () => {
    expect(() => sendToPatient(makeClaim({ partIIIA: null }), NOW)).toThrow(WorkflowError);
  });
});

describe("reporting a problem", () => {
  test("moves a pending claim to needs correction and keeps the report", () => {
    const claim = reportProblem(
      makeClaim({ status: "PENDING_PATIENT_SIGNATURE" }),
      correction,
      NOW,
    );
    expect(claim.status).toBe("NEEDS_CORRECTION");
    expect(claim.correction).toEqual(correction);
  });
});

describe("editing", () => {
  const change = { partIIIA: makePartIIIA({ drugsOutside: 500 }) };

  test.each<ClaimStatus>(["SIGNED", "APPROVED"])(
    "clears the signature of a %s claim, returns it to draft and notifies the patient",
    (status) => {
      const before = makeClaim({ status, partIIIB: makePartIIIB(), approvedAt: NOW });
      const { claim, signatureCleared } = editClaim(before, change, LATER);

      expect(signatureCleared).toBe(true);
      expect(claim.status).toBe("DRAFT");
      expect(claim.partIIIB).toBeNull();
      expect(claim.approvedAt).toBeNull();
      expect(claim.patientNotice?.message).toMatch(/sign again/i);
    },
  );

  test("clears the signature when Part II changes", () => {
    const before = makeClaim({ status: "SIGNED", partIIIB: makePartIIIB() });
    const { claim } = editClaim(before, { partII: makePartII({ firstCaseRate: "I10" }) }, LATER);
    expect(claim.partIIIB).toBeNull();
  });

  test("returns a pending claim to draft and notifies the patient", () => {
    const before = makeClaim({ status: "PENDING_PATIENT_SIGNATURE" });
    const { claim, signatureCleared } = editClaim(before, change, LATER);

    expect(claim.status).toBe("DRAFT");
    expect(signatureCleared).toBe(false);
    expect(claim.patientNotice).not.toBeNull();
  });

  test("keeps the patient's report visible while the clerk corrects the claim", () => {
    const before = makeClaim({ status: "NEEDS_CORRECTION", correction });
    const { claim } = editClaim(before, change, LATER);

    expect(claim.status).toBe("DRAFT");
    expect(claim.correction).toEqual(correction);
  });

  test("keeps the signature when saving without changing anything", () => {
    const before = makeClaim({ status: "SIGNED", partIIIB: makePartIIIB() });
    const result = editClaim(before, { partIIIA: makePartIIIA() }, LATER);

    expect(result.claim).toBe(before);
    expect(result.signatureCleared).toBe(false);
  });

  test("does not notify the patient about a draft they have not seen", () => {
    expect(editClaim(makeClaim(), change, LATER).claim.patientNotice).toBeNull();
  });

  test("refuses to edit a submitted claim", () => {
    expect(() => editClaim(makeClaim({ status: "SUBMITTED" }), change, LATER)).toThrow(
      WorkflowError,
    );
  });

  test("does not mutate the original claim", () => {
    const before = makeClaim({ status: "SIGNED", partIIIB: makePartIIIB() });
    const copy = structuredClone(before);
    editClaim(before, change, LATER);
    expect(before).toEqual(copy);
  });
});
