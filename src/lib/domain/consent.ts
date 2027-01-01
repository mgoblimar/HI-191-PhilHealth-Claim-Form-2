import type { PartIIIB, Relationship, SignerType, SignReason } from "./types";

/** Part III-B of CF2 (revised September 2018), word for word. Do not edit. */
export const CONSENT_TEXT = [
  "I hereby consent to the submission and examination of the patient's pertinent medical records for the purpose of verifying the veracity of this claim to effect efficient processing of benefit payment.",
  "I hereby hold PhilHealth or any of its officers, employees and/or representatives free from any and all legal liabilities relative to the herein-mentioned consent which I have voluntarily and willingly given in connection with this claim for reimbursement before PhilHealth.",
] as const;

export const SIGNER_LABELS: Record<SignerType, string> = {
  PATIENT: "Patient",
  MEMBER: "Member",
  REPRESENTATIVE: "Authorized representative",
};

export const RELATIONSHIP_LABELS: Record<Relationship, string> = {
  SPOUSE: "Spouse",
  CHILD: "Child",
  PARENT: "Parent",
  SIBLING: "Sibling",
  OTHERS: "Others",
};

export const REASON_LABELS: Record<SignReason, string> = {
  INCAPACITATED: "Patient is incapacitated",
  OTHER: "Other reason",
};

export const METHOD_LABELS: Record<PartIIIB["method"], string> = {
  PORTAL_ESIGN: "Signed in the Patient Portal",
  CLERK_UPLOAD: "Scan of the signed form, uploaded by the clerk",
  CLERK_MANUAL: "Recorded by the clerk",
};

export type ConsentInput = Pick<
  PartIIIB,
  | "signerType"
  | "printedName"
  | "thumbmarkUsed"
  | "assistingHciRep"
  | "relationship"
  | "relationshipOther"
  | "reason"
  | "reasonOther"
>;

/** Returns the first problem, or null when the signer's details are complete. */
export function validateConsent(input: ConsentInput): string | null {
  if (!input.printedName.trim()) return "Write the printed name of the signer.";
  if (input.thumbmarkUsed && !input.assistingHciRep.trim()) {
    return "Write the name of the facility representative who assisted with the thumbmark.";
  }
  if (input.signerType !== "REPRESENTATIVE") return null;
  if (!input.relationship) return "Choose the representative’s relationship to the patient.";
  if (input.relationship === "OTHERS" && !input.relationshipOther.trim()) {
    return "Write the representative’s relationship to the patient.";
  }
  if (!input.reason) return "Choose the reason for signing on behalf of the patient.";
  if (input.reason === "OTHER" && !input.reasonOther.trim()) {
    return "Write the reason for signing on behalf of the patient.";
  }
  return null;
}
