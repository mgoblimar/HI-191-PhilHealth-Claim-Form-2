import type { SpecialConsiderationsState } from "@/lib/cf2/part2-8-10";

// Shapes shared by every part of the CF2 system. The mock store keeps claims
// in this form; the Prisma models in prisma/schema.prisma mirror it as tables.

export type Role = "CLERK" | "PATIENT" | "DOCTOR" | "ADMIN";

export type ClaimStatus =
  | "DRAFT"
  | "PENDING_PATIENT_SIGNATURE"
  | "NEEDS_CORRECTION"
  | "SIGNED"
  | "APPROVED"
  | "SUBMITTED";

export interface User {
  id: number;
  name: string;
  role: Role;
  /** Set for clerks (and optionally affiliated doctors). */
  facilityId: string | null;
  /** Set for patients only. */
  memberId: string | null;
  /** Set for accredited doctors only (`####-#########-#`). */
  accreditationNo?: string | null;
}

export interface Facility {
  id: string;
  /** PhilHealth Accreditation Number */
  pan: string;
  name: string;
  street: string;
  city: string;
  province: string;
}

export interface Member {
  /** PhilHealth Identification Number (PIN) */
  id: string;
  lastName: string;
  firstName: string;
  extension: string;
  middleName: string;
}

export type Laterality = "LEFT" | "RIGHT" | "BOTH";

export interface RelatedProcedure {
  procedure: string;
  rvsCode: string;
  /** Date of procedure, "YYYY-MM-DD", or null when blank. */
  dateOfProcedure: string | null;
  laterality: Laterality | null;
}

export interface Diagnosis {
  description: string;
  icd10: string;
  procedure: string;
  rvsCode: string;
  /** Item 7 sub-rows (i, ii, iii) for related procedures, dates, and laterality. */
  procedures?: RelatedProcedure[];
}

export interface ReferralFacility {
  name: string;
  street: string;
  city: string;
  province: string;
  zipCode: string;
}

export interface TransferDetails extends ReferralFacility {
  reason: string;
}

export type ProfessionalSignStatus =
  | "NOT_SENT"
  | "PENDING_SIGNATURE"
  | "SIGNED"
  | "REJECTED";

export type ProfessionalSignMethod = "PORTAL" | "IN_PERSON";

/** Part II item 10. A null coPay means "No co-pay on top of PhilHealth Benefit". */
export interface ClaimProfessional {
  id?: string;
  accreditationNo: string;
  name: string;
  coPay: number | null;
  /** Hand-drawn or generated signature (PNG data URL) and the date signed, "mm-dd-yyyy". */
  signatureDataUrl?: string;
  dateSigned?: string;
  signatureStatus?: ProfessionalSignStatus;
  signatureMethod?: ProfessionalSignMethod | null;
  sentForSignatureAt?: string | null;
  signedByUserId?: number | null;
  signedAt?: string | null;
  rejectionNote?: string | null;
}

export type SpecialPackage =
  | "HEMODIALYSIS"
  | "Z_BENEFIT"
  | "MCP"
  | "TB_DOTS"
  | "ANIMAL_BITE"
  | "NEWBORN_CARE"
  | "HIV_AIDS";

export interface PartII {
  /** Items 1 to 7 (stage 2.1). Date-times are Manila wall time, "YYYY-MM-DDTHH:mm". */
  referredBy: string | null;
  wasReferred?: boolean | null;
  referralDetails?: ReferralFacility | null;
  admittedAt: string | null;
  dischargedAt: string | null;
  disposition: string | null;
  expiredAt?: string | null;
  transferDetails?: TransferDetails | null;
  accommodation: "PRIVATE" | "NON_PRIVATE" | null;
  admissionDiagnosis: string;
  dischargeDiagnoses: Diagnosis[];
  /** Items 8 to 10 (stage 2.2). */
  specialConsiderations: SpecialPackage[];
  firstCaseRate: string | null;
  secondCaseRate: string | null;
  professionals: ClaimProfessional[];
  /** Full item 8 detail (session dates, codes). `specialConsiderations` is derived from it. */
  item8Details?: SpecialConsiderationsState;
}

export type DiscountType = "NONE" | "SENIOR" | "PWD" | "PERSONAL";

/** One row of the Part III-A table: HCI fees or professional fees. */
export interface ChargeRow {
  actual: number;
  discountType: DiscountType;
  discount: number;
  benefit: number;
  paidByMember: boolean;
  paidByHmo: boolean;
  /** Null when "Others" is not ticked. */
  paidByOthers: string | null;
}

export interface HciBreakdown {
  roomAndBoard: number;
  drugsAndMedicines: number;
  laboratoryAndDiagnostic: number;
  operatingRoom: number;
  supplies: number;
  others: number;
}

export interface PartIIIA {
  /** Null when the clerk typed the totals directly. */
  hciBreakdown: HciBreakdown | null;
  pfLines: { doctor: string; amount: number }[] | null;
  hci: ChargeRow;
  pf: ChargeRow;
  /** Null means the "None" box is ticked. */
  drugsOutside: number | null;
  diagnosticsOutside: number | null;
}

export type SignerType = "PATIENT" | "MEMBER" | "REPRESENTATIVE";
export type Relationship = "SPOUSE" | "CHILD" | "PARENT" | "SIBLING" | "OTHERS";
export type SignReason = "INCAPACITATED" | "OTHER";
export type SigningMethod = "PORTAL_ESIGN" | "CLERK_UPLOAD" | "CLERK_MANUAL";
export type SignatureStyle = "TYPED" | "PAD";

export interface PartIIIB {
  signerType: SignerType;
  printedName: string;
  signatureStyle: SignatureStyle | null;
  /** Stored file name of the drawn signature. */
  signatureFile: string | null;
  thumbmarkUsed: boolean;
  assistingHciRep: string;
  relationship: Relationship | null;
  relationshipOther: string;
  reason: SignReason | null;
  reasonOther: string;
  method: SigningMethod;
  /** Stored file name of the scanned paper consent. */
  consentScan: string | null;
  signedByUserId: number;
  signedAt: string;
}

export interface PartIV {
  representativeName: string;
  designation: string;
  /** Date signed, "YYYY-MM-DD". */
  dateSigned: string;
}

/** Parts a patient can mark as wrong. Each maps to a wizard stage in status.ts. */
export type ReportablePart =
  | "FACILITY"
  | "CONFINEMENT"
  | "DIAGNOSES"
  | "PROFESSIONALS"
  | "CASE_RATES"
  | "HCI_CHARGES"
  | "PROFESSIONAL_FEES"
  | "DISCOUNT"
  | "OUTSIDE_PURCHASES";

export interface Correction {
  parts: ReportablePart[];
  note: string;
  reportedAt: string;
}

export interface Claim {
  id: number;
  seriesNo: string;
  facilityId: string;
  memberId: string;
  status: ClaimStatus;
  /** Goes up on every change, so a form opened on an old version is refused. */
  version: number;
  partII: PartII;
  partIIIA: PartIIIA | null;
  partIIIB: PartIIIB | null;
  partIV: PartIV | null;
  /** Latest patient report. Kept through the clerk's edits until the claim is sent again. */
  correction: Correction | null;
  /** In-app notice shown to the patient on My Claims. */
  patientNotice: { message: string; at: string } | null;
  createdByUserId: number;
  createdAt: string;
  updatedAt: string;
  sentAt: string | null;
  approvedAt: string | null;
  submittedAt: string | null;
}

export type AuditAction =
  | "CLAIM_CREATED"
  | "CLAIM_EDITED"
  | "CLAIM_DELETED"
  | "CLAIM_SENT_TO_DOCTOR"
  | "DOCTOR_SIGNED_ITEM_10"
  | "DOCTOR_REQUESTED_CHANGES"
  | "DOCTOR_SIGNATURE_CLEARED"
  | "CLAIM_SENT_FOR_SIGNATURE"
  | "CLAIM_VIEWED_BY_PATIENT"
  | "PATIENT_SIGNED_III_B"
  | "PATIENT_REPORTED_PROBLEM"
  | "CONSENT_UPLOADED_BY_CLERK"
  | "CONSENT_RECORDED_BY_CLERK"
  | "SIGNATURE_CLEARED_BY_EDIT"
  | "CLAIM_APPROVED"
  | "CLAIM_SUBMITTED"
  | "SETTINGS_CHANGED";

export interface AuditLog {
  id: number;
  action: AuditAction;
  claimId: number | null;
  userId: number;
  role: Role;
  at: string;
}

/** Percent taken off the actual charge. */
export type DiscountRates = Record<Exclude<DiscountType, "NONE">, number>;

/** HCI and PF amounts are stored directly, as the split differs by kind and circular. */
export interface CaseRate {
  /** ICD-10 or RVS code. */
  code: string;
  description: string;
  kind: "MEDICAL" | "PROCEDURE";
  hci: number;
  pf: number;
}

export interface Settings {
  discountRates: DiscountRates;
  caseRates: CaseRate[];
  /** How patients sign Part III-B in the portal. */
  signatureStyle: SignatureStyle;
}
