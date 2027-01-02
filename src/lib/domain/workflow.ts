import { isDeepStrictEqual } from "node:util";
import { item8FromPartII } from "@/lib/cf2/part2-8-10-mapping";
import { getProfessionalSignStatus, unsignedProfessionals } from "./doctors";
import type { Claim, ClaimProfessional, ClaimStatus, Correction, PartII, PartIIIA, PartIIIB } from "./types";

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

function requireAllProfessionalsSigned(partII: PartII, action: string) {
  const unsigned = unsignedProfessionals(partII);
  if (unsigned.length > 0) {
    const names = unsigned.map((p) => p.name || p.accreditationNo || "Unnamed professional").join(", ");
    throw new WorkflowError(
      `All listed accredited professionals in Part II Item 10 must sign before the claim can be ${action} (unsigned: ${names}).`,
    );
  }
}

export function sendToPatient(claim: Claim, now: string): Claim {
  requireStatus(claim, ["DRAFT", "NEEDS_CORRECTION"], "sent to the patient");
  if (!claim.partIIIA) {
    throw new WorkflowError("Fill in the Part III-A charges before sending the claim.");
  }
  requireAllProfessionalsSigned(claim.partII, "sent to the patient");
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
  requireAllProfessionalsSigned(claim.partII, "approved");
  return change(claim, now, { status: "APPROVED", approvedAt: now });
}

export function submitClaim(claim: Claim, now: string): Claim {
  requireStatus(claim, ["APPROVED"], "submitted");
  return change(claim, now, { status: "SUBMITTED", submittedAt: now });
}

const SEEN_BY_PATIENT: ClaimStatus[] = ["PENDING_PATIENT_SIGNATURE", "SIGNED", "APPROVED"];

function clinicalSnapshot(partII: PartII) {
  return {
    referredBy: partII.referredBy,
    wasReferred: partII.wasReferred ?? null,
    referralDetails: partII.referralDetails ?? null,
    admittedAt: partII.admittedAt,
    dischargedAt: partII.dischargedAt,
    disposition: partII.disposition,
    expiredAt: partII.expiredAt ?? null,
    transferDetails: partII.transferDetails ?? null,
    accommodation: partII.accommodation,
    admissionDiagnosis: partII.admissionDiagnosis,
    dischargeDiagnoses: partII.dischargeDiagnoses,
    specialConsiderations: partII.specialConsiderations,
    item8: item8FromPartII(partII),
    firstCaseRate: partII.firstCaseRate,
    secondCaseRate: partII.secondCaseRate,
  };
}

function reconcileProfessionals(
  prevPartII: PartII,
  nextPartII: PartII,
): { partII: PartII; doctorSignatureCleared: boolean } {
  if (prevPartII.professionals.length === 0 && nextPartII.professionals.length === 0) {
    return { partII: nextPartII, doctorSignatureCleared: false };
  }
  const clinicalChanged = !isDeepStrictEqual(clinicalSnapshot(prevPartII), clinicalSnapshot(nextPartII));
  let doctorSignatureCleared = false;

  const professionals: ClaimProfessional[] = nextPartII.professionals.map((nextPro) => {
    const prevPro = prevPartII.professionals.find(
      (p) => (nextPro.id && p.id && p.id === nextPro.id) || p.accreditationNo === nextPro.accreditationNo,
    );
    if (!prevPro) return nextPro;

    const prevStatus = getProfessionalSignStatus(prevPro);
    // An in-person signature explicitly added or kept on the clerk's form stays signed unless clinical items changed.
    if (nextPro.signatureMethod === "IN_PERSON" && nextPro.signatureDataUrl && !clinicalChanged) {
      return { ...nextPro, signatureStatus: "SIGNED" };
    }

    if (prevStatus === "SIGNED" || prevStatus === "PENDING_SIGNATURE") {
      const explicitlyCleared = nextPro.signatureStatus === "NOT_SENT";
      const detailsChanged =
        prevPro.accreditationNo !== nextPro.accreditationNo ||
        prevPro.name !== nextPro.name ||
        prevPro.coPay !== nextPro.coPay;

      if (explicitlyCleared || clinicalChanged || detailsChanged) {
        if (prevStatus === "SIGNED") doctorSignatureCleared = true;
        return {
          id: nextPro.id ?? prevPro.id,
          accreditationNo: nextPro.accreditationNo,
          name: nextPro.name,
          coPay: nextPro.coPay,
          signatureStatus: "NOT_SENT",
        };
      }

      return {
        ...prevPro,
        id: nextPro.id ?? prevPro.id,
      };
    }

    return nextPro;
  });

  // Also check if a previously signed professional was completely removed from the list.
  for (const prevPro of prevPartII.professionals) {
    if (getProfessionalSignStatus(prevPro) !== "SIGNED") continue;
    const stillPresent = professionals.some(
      (p) => (prevPro.id && p.id && p.id === prevPro.id) || p.accreditationNo === prevPro.accreditationNo,
    );
    if (!stillPresent) doctorSignatureCleared = true;
  }

  return {
    partII: { ...nextPartII, professionals },
    doctorSignatureCleared,
  };
}

/**
 * Every edit to Part II or Part III-A must go through here. It clears the
 * Part III-B signature, returns the claim to draft and notifies the patient.
 * Unchanged doctors keep their signatures when another doctor is added or edited.
 */
export function editClaim(
  claim: Claim,
  edit: { partII?: PartII; partIIIA?: PartIIIA },
  now: string,
): { claim: Claim; signatureCleared: boolean; doctorSignatureCleared: boolean } {
  requireStatus(
    claim,
    ["DRAFT", "PENDING_PATIENT_SIGNATURE", "NEEDS_CORRECTION", "SIGNED", "APPROVED"],
    "edited",
  );

  const reconciled = edit.partII
    ? reconcileProfessionals(claim.partII, edit.partII)
    : { partII: undefined, doctorSignatureCleared: false };
  const effectiveEdit = reconciled.partII ? { ...edit, partII: reconciled.partII } : edit;

  const isUnchanged =
    (!effectiveEdit.partII || isDeepStrictEqual(effectiveEdit.partII, claim.partII)) &&
    (!effectiveEdit.partIIIA || isDeepStrictEqual(effectiveEdit.partIIIA, claim.partIIIA));
  if (isUnchanged) {
    return { claim, signatureCleared: false, doctorSignatureCleared: false };
  }

  const signatureCleared = claim.partIIIB !== null;
  const message = signatureCleared
    ? "The facility changed this claim after you signed it. Your signature was removed, and you will need to sign again once it is sent back to you."
    : "The facility is changing this claim. You can sign it once it is sent back to you.";

  return {
    claim: change(claim, now, {
      ...effectiveEdit,
      status: "DRAFT",
      partIIIB: null,
      approvedAt: null,
      patientNotice: SEEN_BY_PATIENT.includes(claim.status)
        ? { message, at: now }
        : claim.patientNotice,
    }),
    signatureCleared,
    doctorSignatureCleared: reconciled.doctorSignatureCleared,
  };
}
