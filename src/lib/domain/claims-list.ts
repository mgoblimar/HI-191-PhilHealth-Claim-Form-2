import { unsignedProfessionals } from "./doctors";
import { CLAIM_STATUSES, REPORTABLE_PARTS, WIZARD_STAGES, type StageSlug } from "./status";
import type { Claim, ClaimStatus } from "./types";

export const CLAIMS_PAGE_SIZE = 10;

export type ClaimSortOrder =
  | "NEWEST"
  | "OLDEST"
  | "DISCHARGE_DESC"
  | "DISCHARGE_ASC"
  | "PATIENT_ASC";

export interface EnrichedClaimRow {
  claim: Claim;
  patientName: string;
  patientPin: string;
}

function earliestReportedStage(claim: Claim): StageSlug | null {
  const parts = claim.correction?.parts;
  if (!parts || parts.length === 0) return null;
  const reportedSlugs = new Set(parts.map((part) => REPORTABLE_PARTS[part].stage));
  return WIZARD_STAGES.find((stage) => reportedSlugs.has(stage.slug))?.slug ?? null;
}

function isStage21Complete(claim: Claim): boolean {
  const { partII } = claim;
  return Boolean(
    partII.admittedAt &&
      partII.dischargedAt &&
      partII.disposition &&
      partII.accommodation &&
      partII.admissionDiagnosis.trim() &&
      partII.dischargeDiagnoses.length > 0,
  );
}

function isStage22Complete(claim: Claim): boolean {
  const { partII } = claim;
  if (!partII.firstCaseRate?.trim()) return false;
  if (unsignedProfessionals(partII).length > 0) return false;
  return true;
}

/** Picks the next incomplete wizard stage for a draft claim so "Continue" resumes where encoding left off. */
export function nextDraftStage(claim: Claim): StageSlug {
  const reported = earliestReportedStage(claim);
  if (reported) return reported;
  if (!isStage21Complete(claim)) return "2-1";
  if (!isStage22Complete(claim)) return "2-2";
  return "3-1";
}

/**
 * Primary row action:
 * - DRAFT -> "Continue" (jumping to the next incomplete wizard stage)
 * - Non-draft editable statuses -> "Edit" (jumping to reported stage if NEEDS_CORRECTION, else Stage 1)
 * - SUBMITTED -> null (hidden)
 */
export function primaryClaimAction(
  claim: Claim,
): { label: "Continue" | "Edit"; href: string } | null {
  if (claim.status === "SUBMITTED") return null;
  if (claim.status === "DRAFT") {
    return {
      label: "Continue",
      href: `/main/claims/${claim.id}/edit/${nextDraftStage(claim)}`,
    };
  }
  const targetStage =
    claim.status === "NEEDS_CORRECTION" ? (earliestReportedStage(claim) ?? "1") : "1";
  return {
    label: "Edit",
    href: `/main/claims/${claim.id}/edit/${targetStage}`,
  };
}

export function parseStatusFilter(raw: string | undefined): ClaimStatus | "ALL" {
  if (!raw) return "ALL";
  return (CLAIM_STATUSES as string[]).includes(raw) ? (raw as ClaimStatus) : "ALL";
}

export function filterAndSortClaims(
  rows: EnrichedClaimRow[],
  options: {
    query: string;
    status: ClaimStatus | "ALL";
    sort: ClaimSortOrder;
  },
): EnrichedClaimRow[] {
  const q = options.query.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, "");
  const tokens = q ? q.split(/[\s,]+/).filter(Boolean) : [];

  const filtered = rows.filter(({ claim, patientName, patientPin }) => {
    if (options.status !== "ALL" && claim.status !== options.status) return false;
    if (!q) return true;

    const seriesLower = claim.seriesNo.toLowerCase();
    const nameLower = patientName.toLowerCase();
    const pinLower = patientPin.toLowerCase();

    if (seriesLower.includes(q) || nameLower.includes(q) || pinLower.includes(q)) return true;
    if (qDigits.length >= 2 && patientPin.replace(/\D/g, "").includes(qDigits)) return true;
    if (tokens.length > 1 && tokens.every((tok) => nameLower.includes(tok) || seriesLower.includes(tok))) {
      return true;
    }
    return false;
  });

  return [...filtered].sort((a, b) => {
    switch (options.sort) {
      case "OLDEST":
        return a.claim.id - b.claim.id;
      case "DISCHARGE_DESC": {
        const da = a.claim.partII.dischargedAt ?? "";
        const db = b.claim.partII.dischargedAt ?? "";
        if (!da && !db) return b.claim.id - a.claim.id;
        if (!da) return 1;
        if (!db) return -1;
        return db.localeCompare(da) || b.claim.id - a.claim.id;
      }
      case "DISCHARGE_ASC": {
        const da = a.claim.partII.dischargedAt ?? "";
        const db = b.claim.partII.dischargedAt ?? "";
        if (!da && !db) return b.claim.id - a.claim.id;
        if (!da) return 1;
        if (!db) return -1;
        return da.localeCompare(db) || b.claim.id - a.claim.id;
      }
      case "PATIENT_ASC":
        return a.patientName.localeCompare(b.patientName) || b.claim.id - a.claim.id;
      case "NEWEST":
      default:
        return b.claim.id - a.claim.id;
    }
  });
}
