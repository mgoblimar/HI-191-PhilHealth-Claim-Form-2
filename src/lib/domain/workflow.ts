import { isDeepStrictEqual } from "node:util";
import type { Claim, ClaimStatus, Correction, PartII, PartIIIA, PartIIIB } from "./types";

/** A status change that the claim's current state does not allow. Safe to show to users. */
export class WorkflowError extends Error {
  override name = "WorkflowError";
}

function requireStatus(claim: Claim, allowed: ClaimStatus[], action: string) {
  if (!allowed.includes(claim.status)) {
    throw new WorkflowError(`This claim can no longer be ${action}. Reload to see its current status.`);
  }
}

function change(claim: Claim, now: string, patch: Partial<Claim>): Claim {
  return { ...claim, ...patch, version: claim.version + 1, updatedAt: now };
}

export function sendToPatient(claim: Claim, now: string): Claim {
  requireStatus(claim, ["DRAFT", "NEEDS_CORRECTION"], "sent to the patient");
  if (!claim.partIIIA) {
    throw new WorkflowError("Fill in the Part III-A charges before sending the claim.");
  }
  return change(claim, now, {
    status: "PENDING_PATIENT_SIGNATURE",
    sentAt: now,
    correction: null,
    patientNotice: { message: "This claim is ready for your signature.", at: now },
  });
}

export function signClaim(claim: Claim, partIIIB: PartIIIB, now: string): Claim {
  requireStatus(claim, ["PENDING_PATIENT_SIGNATURE"], "signed");
  return change(claim, now, { status: "SIGNED", partIIIB, patientNotice: null });
}

export function reportProblem(claim: Claim, correction: Correction, now: string): Claim {
  requireStatus(claim, ["PENDING_PATIENT_SIGNATURE"], "reported");
  return change(claim, now, { status: "NEEDS_CORRECTION", correction, patientNotice: null });
}

/** "Approved" means the clerk has checked the signed claim. */
export function approveClaim(claim: Claim, now: string): Claim {
  requireStatus(claim, ["SIGNED"], "approved");
  return change(claim, now, { status: "APPROVED", approvedAt: now });
}

export function submitClaim(claim: Claim, now: string): Claim {
  requireStatus(claim, ["APPROVED"], "submitted");
  return change(claim, now, { status: "SUBMITTED", submittedAt: now });
}

const SEEN_BY_PATIENT: ClaimStatus[] = ["PENDING_PATIENT_SIGNATURE", "SIGNED", "APPROVED"];

/**
 * Every edit to Part II or Part III-A must go through here. It clears the
 * Part III-B signature, returns the claim to draft and notifies the patient.
 */
export function editClaim(
  claim: Claim,
  edit: { partII?: PartII; partIIIA?: PartIIIA },
  now: string,
): { claim: Claim; signatureCleared: boolean } {
  requireStatus(
    claim,
    ["DRAFT", "PENDING_PATIENT_SIGNATURE", "NEEDS_CORRECTION", "SIGNED", "APPROVED"],
    "edited",
  );

  const isUnchanged =
    (!edit.partII || isDeepStrictEqual(edit.partII, claim.partII)) &&
    (!edit.partIIIA || isDeepStrictEqual(edit.partIIIA, claim.partIIIA));
  if (isUnchanged) return { claim, signatureCleared: false };

  const signatureCleared = claim.partIIIB !== null;
  const message = signatureCleared
    ? "The facility changed this claim after you signed it. Your signature was removed, and you will need to sign again once it is sent back to you."
    : "The facility is changing this claim. You can sign it once it is sent back to you.";

  return {
    claim: change(claim, now, {
      ...edit,
      status: "DRAFT",
      partIIIB: null,
      approvedAt: null,
      patientNotice: SEEN_BY_PATIENT.includes(claim.status)
        ? { message, at: now }
        : claim.patientNotice,
    }),
    signatureCleared,
  };
}
