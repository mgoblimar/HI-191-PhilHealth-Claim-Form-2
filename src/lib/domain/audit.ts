import type { AuditAction, Role } from "./types";

export const AUDIT_ACTION_ORDER: AuditAction[] = [
  "CLAIM_CREATED",
  "CLAIM_EDITED",
  "CLAIM_DELETED",
  "CLAIM_SENT_TO_DOCTOR",
  "DOCTOR_SIGNED_ITEM_10",
  "DOCTOR_REQUESTED_CHANGES",
  "DOCTOR_SIGNATURE_CLEARED",
  "CLAIM_SENT_FOR_SIGNATURE",
  "CLAIM_VIEWED_BY_PATIENT",
  "PATIENT_SIGNED_III_B",
  "PATIENT_REPORTED_PROBLEM",
  "CONSENT_UPLOADED_BY_CLERK",
  "CONSENT_RECORDED_BY_CLERK",
  "SIGNATURE_CLEARED_BY_EDIT",
  "CLAIM_APPROVED",
  "CLAIM_SUBMITTED",
  "SETTINGS_CHANGED",
];

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  CLAIM_CREATED: "Claim created",
  CLAIM_EDITED: "Claim edited",
  CLAIM_DELETED: "Claim deleted",
  CLAIM_SENT_TO_DOCTOR: "Sent to doctor for Item 10 approval",
  DOCTOR_SIGNED_ITEM_10: "Doctor signed Item 10",
  DOCTOR_REQUESTED_CHANGES: "Doctor requested changes on Item 10",
  DOCTOR_SIGNATURE_CLEARED: "Doctor signature cleared by edit",
  CLAIM_SENT_FOR_SIGNATURE: "Sent for patient signature",
  CLAIM_VIEWED_BY_PATIENT: "Viewed by patient",
  PATIENT_SIGNED_III_B: "Patient signed Part III-B",
  PATIENT_REPORTED_PROBLEM: "Patient reported problem",
  CONSENT_UPLOADED_BY_CLERK: "Consent uploaded by clerk",
  CONSENT_RECORDED_BY_CLERK: "Consent recorded by clerk",
  SIGNATURE_CLEARED_BY_EDIT: "Signature cleared by edit",
  CLAIM_APPROVED: "Claim approved",
  CLAIM_SUBMITTED: "Claim submitted",
  SETTINGS_CHANGED: "Settings changed",
};

export const ROLE_LABELS: Record<Role, string> = {
  CLERK: "Clerk",
  PATIENT: "Patient",
  DOCTOR: "Doctor",
  ADMIN: "Admin",
};
