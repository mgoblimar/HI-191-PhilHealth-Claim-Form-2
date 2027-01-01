import type { ClaimStatus, ReportablePart } from "./types";

/** In workflow order. Charts and filters rely on this order staying fixed. */
export const CLAIM_STATUSES: ClaimStatus[] = [
  "DRAFT",
  "PENDING_PATIENT_SIGNATURE",
  "NEEDS_CORRECTION",
  "SIGNED",
  "APPROVED",
  "SUBMITTED",
];

export const STATUS_LABELS: Record<ClaimStatus, string> = {
  DRAFT: "Draft",
  PENDING_PATIENT_SIGNATURE: "Pending patient signature",
  NEEDS_CORRECTION: "Needs correction",
  SIGNED: "Signed",
  APPROVED: "Approved",
  SUBMITTED: "Submitted",
};

export type StageSlug = "1" | "2-1" | "2-2" | "3-1" | "3-2" | "4";

export interface WizardStage {
  slug: StageSlug;
  number: string;
  part: string;
  title: string;
  owner: string;
}

export const WIZARD_STAGES: WizardStage[] = [
  { slug: "1", number: "1", part: "Part I", title: "Health care institution", owner: "Lea" },
  { slug: "2-1", number: "2.1", part: "Part II, items 1–7", title: "Patient confinement", owner: "Je" },
  { slug: "2-2", number: "2.2", part: "Part II, items 8–10", title: "Packages, case rates, doctors", owner: "MacB" },
  { slug: "3-1", number: "3.1", part: "Part III-A", title: "Charges", owner: "Xenix" },
  { slug: "3-2", number: "3.2", part: "Part III-B", title: "Patient signature", owner: "Xenix" },
  { slug: "4", number: "4", part: "Part IV", title: "Check and submit", owner: "Lea" },
];

export const REPORTABLE_PARTS: Record<ReportablePart, { label: string; stage: StageSlug }> = {
  FACILITY: { label: "Hospital or clinic details", stage: "1" },
  CONFINEMENT: { label: "Confinement dates", stage: "2-1" },
  DIAGNOSES: { label: "Diagnoses or procedures", stage: "2-1" },
  CASE_RATES: { label: "Case rates", stage: "2-2" },
  PROFESSIONALS: { label: "Doctors", stage: "2-2" },
  HCI_CHARGES: { label: "Hospital charges", stage: "3-1" },
  PROFESSIONAL_FEES: { label: "Professional fees", stage: "3-1" },
  DISCOUNT: { label: "Discount", stage: "3-1" },
  OUTSIDE_PURCHASES: { label: "Medicines or tests bought separately", stage: "3-1" },
};
