import { manilaDate } from "./format";
import { money, totalsOf } from "./part-iii-a";
import { CLAIM_STATUSES, STATUS_LABELS } from "./status";
import type { ChargeRow, Claim, ClaimStatus, Diagnosis, SpecialPackage } from "./types";

const DAY_MS = 86_400_000;
const TOP_DIAGNOSES = 10;

/** The form must be filed within 60 calendar days from discharge. */
export const FILING_LIMIT_DAYS = 60;
export const FILING_WARNING_DAYS = 45;

export const PACKAGE_LABELS: Record<SpecialPackage, string> = {
  HEMODIALYSIS: "Hemodialysis",
  Z_BENEFIT: "Z-Benefit",
  MCP: "Maternity care (MCP)",
  TB_DOTS: "TB DOTS",
  ANIMAL_BITE: "Animal bite",
  NEWBORN_CARE: "Newborn care",
  HIV_AIDS: "HIV/AIDS",
};

export type DateBasis = "DISCHARGE" | "SUBMITTED";

export interface ReportFilters {
  basis: DateBasis;
  /** Both ends are included, "YYYY-MM-DD". */
  from: string | null;
  to: string | null;
  status: ClaimStatus | null;
  facilityId: string | null;
}

function claimDate(claim: Claim, basis: DateBasis): string | null {
  if (basis === "SUBMITTED") return claim.submittedAt && manilaDate(claim.submittedAt);
  return claim.partII.dischargedAt?.slice(0, 10) ?? null;
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / DAY_MS);
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

export function filterClaims(claims: Claim[], filters: ReportFilters): Claim[] {
  return claims.filter((claim) => {
    if (filters.status && claim.status !== filters.status) return false;
    if (filters.facilityId && claim.facilityId !== filters.facilityId) return false;
    if (!filters.from && !filters.to) return true;
    const date = claimDate(claim, filters.basis);
    if (!date) return false;
    return (!filters.from || date >= filters.from) && (!filters.to || date <= filters.to);
  });
}

export interface ChargeTotals {
  actual: number;
  benefit: number;
  coPay: number;
}

/** The benefit actually used: a case rate above the remaining charge does not count. */
function appliedBenefit(row: ChargeRow): number {
  return Math.min(row.benefit, Math.max(0, row.actual - row.discount));
}

function chargeTotals(claims: Claim[]): ChargeTotals {
  return claims.reduce<ChargeTotals>(
    (sum, { partIIIA }) => {
      if (!partIIIA) return sum;
      const totals = totalsOf(partIIIA);
      return {
        actual: money(sum.actual + totals.grandTotalActual),
        benefit: money(sum.benefit + appliedBenefit(partIIIA.hci) + appliedBenefit(partIIIA.pf)),
        coPay: money(sum.coPay + totals.totalCoPay),
      };
    },
    { actual: 0, benefit: 0, coPay: 0 },
  );
}

function countByStatus(claims: Claim[]): Record<ClaimStatus, number> {
  return Object.fromEntries(
    CLAIM_STATUSES.map((status) => [status, claims.filter((c) => c.status === status).length]),
  ) as Record<ClaimStatus, number>;
}

export function summarize(claims: Claim[]) {
  const stays = claims.flatMap(({ partII: { admittedAt, dischargedAt } }) =>
    admittedAt && dischargedAt ? [daysBetween(admittedAt, dischargedAt)] : [],
  );
  return {
    total: claims.length,
    counts: countByStatus(claims),
    ...chargeTotals(claims),
    averageStay: average(stays),
  };
}

export const claimMonth = (claim: Claim, basis: DateBasis): string | null =>
  claimDate(claim, basis)?.slice(0, 7) ?? null;

function nextMonth(month: string): string {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 7);
}

export function claimsByMonth(claims: Claim[], basis: DateBasis) {
  const present = claims.flatMap((claim) => claimMonth(claim, basis) ?? []).sort();
  const last = present.at(-1);
  const months: string[] = [];
  for (let month = present[0]; last && month <= last; month = nextMonth(month)) months.push(month);
  return months.map((month) => ({
    month,
    counts: countByStatus(claims.filter((claim) => claimMonth(claim, basis) === month)),
  }));
}

/** Claims without a key, such as those without a discharge date yet, are left out. */
export function chargesBy(
  claims: Claim[],
  keyOf: (claim: Claim) => string | null,
): (ChargeTotals & { key: string })[] {
  const keys = [...new Set(claims.flatMap((claim) => keyOf(claim) ?? []))].sort();
  return keys.map((key) => ({
    key,
    ...chargeTotals(claims.filter((claim) => keyOf(claim) === key)),
  }));
}

/** The ICD-10 code may still be blank in a draft; the description tells those apart. */
const diagnosisKey = (diagnosis: Diagnosis) => diagnosis.icd10 || diagnosis.description;

export function topDiagnoses(claims: Claim[]) {
  const diagnoses = claims.flatMap((claim) => claim.partII.dischargeDiagnoses);
  const keys = [...new Set(diagnoses.map(diagnosisKey))].filter(Boolean);
  return keys
    .map((key) => {
      const matches = diagnoses.filter((diagnosis) => diagnosisKey(diagnosis) === key);
      return { icd10: matches[0].icd10, description: matches[0].description, count: matches.length };
    })
    .sort((a, b) => b.count - a.count || a.icd10.localeCompare(b.icd10))
    .slice(0, TOP_DIAGNOSES);
}

export function countPackages(claims: Claim[]): Record<SpecialPackage, number> {
  const packages = Object.keys(PACKAGE_LABELS) as SpecialPackage[];
  return Object.fromEntries(
    packages.map((name) => [
      name,
      claims.filter((claim) => claim.partII.specialConsiderations.includes(name)).length,
    ]),
  ) as Record<SpecialPackage, number>;
}

/** Unsubmitted claims by days since discharge, most urgent first. */
export function filingDeadlines(claims: Claim[], today: string) {
  return claims
    .flatMap((claim) => {
      const discharged = claimDate(claim, "DISCHARGE");
      if (claim.status === "SUBMITTED" || !discharged) return [];
      const days = daysBetween(discharged, today);
      const flag =
        days > FILING_LIMIT_DAYS
          ? ("LATE" as const)
          : days >= FILING_WARNING_DAYS
            ? ("NEAR" as const)
            : ("OK" as const);
      return [{ claim, days, flag }];
    })
    .sort((a, b) => b.days - a.days);
}

/** Average days, by Manila calendar date. */
export function turnaround(claims: Claim[]) {
  return {
    toSubmission: average(
      claims.flatMap(({ submittedAt, partII: { dischargedAt } }) =>
        submittedAt && dischargedAt ? [daysBetween(dischargedAt, manilaDate(submittedAt))] : [],
      ),
    ),
    toSignature: average(
      claims.flatMap(({ sentAt, partIIIB }) =>
        sentAt && partIIIB ? [daysBetween(manilaDate(sentAt), manilaDate(partIIIB.signedAt))] : [],
      ),
    ),
  };
}

interface CsvNames {
  facility: (claim: Claim) => string;
  /** Null when the reader may not see patient names. */
  patient: ((claim: Claim) => string) | null;
}

/** Quotes a cell, and stops spreadsheets from running text that starts like a formula. */
function csvCell(value: string | number | null): string {
  if (typeof value === "number") return String(value);
  const text = value ?? "";
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function claimsToCsv(claims: Claim[], names: CsvNames): string {
  const header = [
    "Series no.",
    "Facility",
    ...(names.patient ? ["Patient"] : []),
    "Status",
    "Admitted",
    "Discharged",
    "Submitted",
    "First ICD-10",
    "Actual charges",
    "PhilHealth benefit",
    "Co-pay",
  ];
  const rows = claims.map((claim) => {
    const totals = claim.partIIIA && chargeTotals([claim]);
    return [
      claim.seriesNo,
      names.facility(claim),
      ...(names.patient ? [names.patient(claim)] : []),
      STATUS_LABELS[claim.status],
      claim.partII.admittedAt?.slice(0, 10) ?? "",
      claimDate(claim, "DISCHARGE"),
      claimDate(claim, "SUBMITTED"),
      claim.partII.dischargeDiagnoses[0]?.icd10 ?? "",
      totals?.actual ?? "",
      totals?.benefit ?? "",
      totals?.coPay ?? "",
    ];
  });
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}
