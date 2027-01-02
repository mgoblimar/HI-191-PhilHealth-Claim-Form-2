import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { makePartII, makePartIIIA } from "@/test/factories";
import { MEMBERS, USERS } from "./accounts";
import { createClaim, getClaim, listClaims, savePartII } from "./claims";
import {
  cancelDoctorApprovalRequest,
  requestItem10ChangesAsDoctor,
  sendDoctorForApproval,
  signItem10AsDoctor,
} from "./doctors";
import { savePartIIIA } from "./part-iii";
import { readDb } from "./store";

const clerkOne = USERS.find((u) => u.id === 1)!;
const drReyes = USERS.find((u) => u.accreditationNo === "1011-000104729-1")!;
const drCruz = USERS.find((u) => u.accreditationNo === "1022-000209458-2")!;
const SAMPLE_SIG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

beforeEach(() => {
  process.env.MOCK_DATA_DIR = mkdtempSync(path.join(tmpdir(), "cf2-doctors-"));
});

afterEach(() => {
  rmSync(process.env.MOCK_DATA_DIR!, { recursive: true });
  delete process.env.MOCK_DATA_DIR;
});

describe("per-doctor Item 10 approval workflow", () => {
  test("sends each doctor individually without disturbing an already-signed doctor", () => {
    const claim = createClaim(clerkOne, MEMBERS[0].id);
    const partIIWithReyes = makePartII({
      professionals: [
        {
          id: "pf-1",
          accreditationNo: "1011-000104729-1",
          name: "REYES, SAMPLE, MD",
          coPay: null,
          signatureStatus: "NOT_SENT",
        },
        {
          id: "pf-2",
          accreditationNo: "1022-000209458-2",
          name: "CRUZ, SAMPLE, MD",
          coPay: 1000,
          signatureStatus: "NOT_SENT",
        },
      ],
    });

    // Before sending, neither doctor sees the draft claim in their portal
    const saved = savePartII(clerkOne, claim.id, claim.version, partIIWithReyes);
    expect(listClaims(drReyes).map((c) => c.id)).not.toContain(claim.id);
    expect(listClaims(drCruz).map((c) => c.id)).not.toContain(claim.id);

    // Clerk clicks "Send for approval" ONLY for Doctor #1 (Dr. Reyes)
    const afterSend1 = sendDoctorForApproval(
      clerkOne,
      claim.id,
      saved.version,
      saved.partII,
      "pf-1",
    );
    expect(afterSend1.partII.professionals[0].signatureStatus).toBe("PENDING_SIGNATURE");
    expect(afterSend1.partII.professionals[1].signatureStatus).toBe("NOT_SENT");
    expect(listClaims(drReyes).map((c) => c.id)).toContain(claim.id);
    expect(listClaims(drCruz).map((c) => c.id)).not.toContain(claim.id);

    // Dr. Reyes edits their own printed name & co-pay and signs
    const afterSign1 = signItem10AsDoctor(drReyes, claim.id, afterSend1.version, {
      printedName: "REYES, SAMPLE M., MD",
      coPay: 1800,
      signatureDataUrl: SAMPLE_SIG,
    });
    expect(afterSign1.partII.professionals[0]).toMatchObject({
      name: "REYES, SAMPLE M., MD",
      coPay: 1800,
      signatureStatus: "SIGNED",
      signatureMethod: "PORTAL",
      signedByUserId: drReyes.id,
    });
    expect(afterSign1.partII.professionals[0].dateSigned).toMatch(/^\d{2}-\d{2}-\d{4}$/);

    // Cannot send to patient yet because Dr. Cruz (pf-2) has not signed
    const charges = makePartIIIA({
      hci: { ...makePartIIIA().hci, actual: 10000 },
      pf: { ...makePartIIIA().pf, actual: 4500 },
    });
    expect(() =>
      savePartIIIA(clerkOne, claim.id, afterSign1.version, charges, { send: true }),
    ).toThrow(/Item 10 must sign/i);

    // Clerk now sends Doctor #2 (Dr. Cruz) for approval — Dr. Reyes stays SIGNED!
    const afterSend2 = sendDoctorForApproval(
      clerkOne,
      claim.id,
      afterSign1.version,
      afterSign1.partII,
      "pf-2",
    );
    expect(afterSend2.partII.professionals[0].signatureStatus).toBe("SIGNED");
    expect(afterSend2.partII.professionals[1].signatureStatus).toBe("PENDING_SIGNATURE");
    expect(listClaims(drCruz).map((c) => c.id)).toContain(claim.id);

    // Dr. Cruz updates co-pay to No co-pay and signs
    const afterSign2 = signItem10AsDoctor(drCruz, claim.id, afterSend2.version, {
      printedName: "CRUZ, SAMPLE P., MD",
      coPay: null,
      signatureDataUrl: SAMPLE_SIG,
    });
    expect(afterSign2.partII.professionals[0].signatureStatus).toBe("SIGNED");
    expect(afterSign2.partII.professionals[1]).toMatchObject({
      name: "CRUZ, SAMPLE P., MD",
      coPay: null,
      signatureStatus: "SIGNED",
    });

    // Now that all listed doctors have signed, sending to patient succeeds!
    const sentToPatient = savePartIIIA(clerkOne, claim.id, afterSign2.version, charges, {
      send: true,
    });
    expect(sentToPatient.status).toBe("PENDING_PATIENT_SIGNATURE");
  });

  test("refuses suspended, expired, or unlisted accreditation numbers for portal sending", () => {
    const claim = createClaim(clerkOne, MEMBERS[0].id);
    // P5 in MOCK_PROFESSIONALS is SUSPENDED: 1055-000523645-5
    const suspendedPartII = makePartII({
      professionals: [
        { id: "pf-1", accreditationNo: "1055-000523645-5", name: "DELA PENA, CORAZON, MD", coPay: null },
      ],
    });
    expect(() =>
      sendDoctorForApproval(clerkOne, claim.id, claim.version, suspendedPartII, "pf-1"),
    ).toThrow(/suspended/i);

    const unknownPartII = makePartII({
      professionals: [
        { id: "pf-1", accreditationNo: "9999-999999999-9", name: "UNKNOWN, DOCTOR, MD", coPay: null },
      ],
    });
    expect(() =>
      sendDoctorForApproval(clerkOne, claim.id, claim.version, unknownPartII, "pf-1"),
    ).toThrow(/not in the accredited professionals directory/i);
  });

  test("allows a doctor to request corrections and lets the clerk cancel or resend", () => {
    const claim = createClaim(clerkOne, MEMBERS[0].id);
    const partII = makePartII({
      professionals: [
        { id: "pf-1", accreditationNo: "1011-000104729-1", name: "REYES, SAMPLE, MD", coPay: null },
      ],
    });
    const sent = sendDoctorForApproval(clerkOne, claim.id, claim.version, partII, "pf-1");

    // Unlisted doctor cannot sign or reject
    expect(() =>
      requestItem10ChangesAsDoctor(drCruz, claim.id, sent.version, "Not my case"),
    ).toThrow();

    const rejected = requestItem10ChangesAsDoctor(
      drReyes,
      claim.id,
      sent.version,
      "Please fix discharge diagnosis ICD-10 code.",
    );
    expect(rejected.partII.professionals[0]).toMatchObject({
      signatureStatus: "REJECTED",
      rejectionNote: "Please fix discharge diagnosis ICD-10 code.",
    });
    expect(readDb().auditLogs.at(-1)?.action).toBe("DOCTOR_REQUESTED_CHANGES");

    // Clerk resends after fixing, then cancels request
    const resent = sendDoctorForApproval(clerkOne, claim.id, rejected.version, rejected.partII, "pf-1");
    expect(resent.partII.professionals[0]).toMatchObject({
      signatureStatus: "PENDING_SIGNATURE",
      rejectionNote: null,
    });

    const cancelled = cancelDoctorApprovalRequest(clerkOne, claim.id, resent.version, "pf-1");
    expect(getClaim(clerkOne, claim.id)?.partII.professionals[0].signatureStatus).toBe("NOT_SENT");
    expect(cancelled.version).toBe(resent.version + 1);
  });

  test("clears a doctor's portal signature if clinical Part II details change later", () => {
    const claim = createClaim(clerkOne, MEMBERS[0].id);
    const partII = makePartII({
      professionals: [
        { id: "pf-1", accreditationNo: "1011-000104729-1", name: "REYES, SAMPLE, MD", coPay: null },
      ],
    });
    const sent = sendDoctorForApproval(clerkOne, claim.id, claim.version, partII, "pf-1");
    const signed = signItem10AsDoctor(drReyes, claim.id, sent.version, {
      printedName: "REYES, SAMPLE, MD",
      coPay: null,
      signatureDataUrl: SAMPLE_SIG,
    });
    expect(signed.partII.professionals[0].signatureStatus).toBe("SIGNED");

    // Clerk edits clinical diagnosis -> doctor signature is cleared and logged
    const edited = savePartII(
      clerkOne,
      claim.id,
      signed.version,
      { ...signed.partII, admissionDiagnosis: "Severe community-acquired pneumonia" },
    );
    expect(edited.partII.professionals[0].signatureStatus).toBe("NOT_SENT");
    expect(edited.partII.professionals[0].signatureDataUrl).toBeUndefined();
    expect(readDb().auditLogs.map((l) => l.action)).toContain("DOCTOR_SIGNATURE_CLEARED");
  });
});
