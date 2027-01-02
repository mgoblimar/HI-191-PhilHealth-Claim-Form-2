/**
 * CF-2 (Rev. Sept 2018) Part II, Items 1–7: data model, defaults, helpers, validation.
 *
 * Pure TypeScript (no React) so server actions, mappings, and tests can import it freely.
 */

import type { Laterality } from "@/lib/domain/types";
import { normalizeUpper, type ValidationIssue } from "./part2-8-10";

export { normalizeUpper, type ValidationIssue };

/* ------------------------------------------------------------------ */
/* Constants                                                          */
/* ------------------------------------------------------------------ */

export const DISPOSITION_OPTIONS = [
  { value: "IMPROVED", label: "Improved" },
  { value: "RECOVERED", label: "Recovered" },
  { value: "HOME_DAMA", label: "Home/Discharged Against Medical Advise" },
  { value: "ABSCONDED", label: "Absconded" },
  { value: "EXPIRED", label: "Expired" },
  { value: "TRANSFERRED", label: "Transferred/Referred" },
] as const;

export type DispositionCode = (typeof DISPOSITION_OPTIONS)[number]["value"];

export const ACCOMMODATION_OPTIONS = [
  { value: "PRIVATE", label: "Private" },
  { value: "NON_PRIVATE", label: "Non-Private (Charity/Service)" },
] as const;

export const LATERALITY_OPTIONS: { value: Laterality; label: string }[] = [
  { value: "LEFT", label: "left" },
  { value: "RIGHT", label: "right" },
  { value: "BOTH", label: "both" },
];

export const MIN_DISCHARGE_DIAGNOSES = 2;
export const PROCEDURES_PER_DIAGNOSIS = 3;

/* ------------------------------------------------------------------ */
/* Draft interfaces                                                   */
/* ------------------------------------------------------------------ */

export interface DateTimeDraft {
  /** `YYYY-MM-DD` (native `<input type="date">` value) */
  date: string;
  /** `01`–`12` */
  hour: string;
  /** `00`–`59` */
  minute: string;
  period: "AM" | "PM" | null;
}

export interface ReferralFacilityDraft {
  name: string;
  street: string;
  city: string;
  province: string;
  zipCode: string;
}

export interface Item2ReferralDraft extends ReferralFacilityDraft {
  referred: "YES" | "NO" | null;
}

export interface Item4DispositionDraft {
  disposition: DispositionCode | null;
  expired: DateTimeDraft;
  transfer: ReferralFacilityDraft & { reason: string };
}

export interface RelatedProcedureDraft {
  id: string;
  procedure: string;
  rvsCode: string;
  /** `YYYY-MM-DD` (native `<input type="date">` value) */
  dateOfProcedure: string;
  laterality: Laterality | null;
}

export interface DischargeDiagnosisDraft {
  id: string;
  description: string;
  icd10: string;
  procedures: RelatedProcedureDraft[];
}

export interface CF2PartII_1_to_7_Draft {
  item2: Item2ReferralDraft;
  item3: {
    admitted: DateTimeDraft;
    discharged: DateTimeDraft;
  };
  item4: Item4DispositionDraft;
  item5: {
    accommodation: "PRIVATE" | "NON_PRIVATE" | null;
  };
  item6: {
    admissionDiagnosis: string;
  };
  item7: DischargeDiagnosisDraft[];
}

/* ------------------------------------------------------------------ */
/* Factories                                                          */
/* ------------------------------------------------------------------ */

export function createEmptyDateTime(): DateTimeDraft {
  return { date: "", hour: "", minute: "", period: null };
}

export function createEmptyReferralFacility(): ReferralFacilityDraft {
  return { name: "", street: "", city: "", province: "", zipCode: "" };
}

export function createEmptyRelatedProcedure(id?: string): RelatedProcedureDraft {
  return {
    id: id ?? `proc-${globalThis.crypto.randomUUID()}`,
    procedure: "",
    rvsCode: "",
    dateOfProcedure: "",
    laterality: null,
  };
}

export function createEmptyDischargeDiagnosis(id?: string): DischargeDiagnosisDraft {
  const baseId = id ?? `diag-${globalThis.crypto.randomUUID()}`;
  return {
    id: baseId,
    description: "",
    icd10: "",
    procedures: Array.from({ length: PROCEDURES_PER_DIAGNOSIS }, (_, i) =>
      createEmptyRelatedProcedure(`${baseId}-p${i + 1}`),
    ),
  };
}

export function createEmptyPartII17Draft(): CF2PartII_1_to_7_Draft {
  return {
    item2: {
      referred: null,
      ...createEmptyReferralFacility(),
    },
    item3: {
      admitted: createEmptyDateTime(),
      discharged: createEmptyDateTime(),
    },
    item4: {
      disposition: null,
      expired: createEmptyDateTime(),
      transfer: { ...createEmptyReferralFacility(), reason: "" },
    },
    item5: { accommodation: null },
    item6: { admissionDiagnosis: "" },
    item7: Array.from({ length: MIN_DISCHARGE_DIAGNOSES }, (_, i) =>
      createEmptyDischargeDiagnosis(`diag-${i + 1}`),
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Formatting & date/time conversion helpers                          */
/* ------------------------------------------------------------------ */

export function digitsOnly(raw: string, maxLength: number): string {
  return raw.replace(/\D/g, "").slice(0, maxLength);
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidIsoDate(value: string): boolean {
  const m = ISO_DATE_RE.exec(value);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(year, month, 0).getDate();
  return day <= daysInMonth;
}

const WALL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** Splits `"YYYY-MM-DDTHH:mm"` Manila wall time into calendar date + 12-hour CF2 time fields. */
export function splitWallDateTime(wall: string | null | undefined): DateTimeDraft {
  if (!wall) return createEmptyDateTime();
  const m = WALL_RE.exec(wall.trim());
  if (!m) return createEmptyDateTime();
  const [, year, month, day, hhStr, mmStr] = m;
  const h24 = Number(hhStr);
  const minuteNum = Number(mmStr);
  if (h24 < 0 || h24 > 23 || minuteNum < 0 || minuteNum > 59) return createEmptyDateTime();
  const period: "AM" | "PM" = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    date: `${year}-${month}-${day}`,
    hour: String(h12).padStart(2, "0"),
    minute: mmStr,
    period,
  };
}

/** Composes calendar date + 12-hour CF2 time fields into `"YYYY-MM-DDTHH:mm"`, or `null` if incomplete/invalid. */
export function composeWallDateTime(dt: DateTimeDraft): string | null {
  if (!isValidIsoDate(dt.date)) return null;
  if (!/^\d{1,2}$/.test(dt.hour.trim()) || !/^\d{2}$/.test(dt.minute.trim())) return null;
  const h12 = Number(dt.hour);
  const min = Number(dt.minute);
  if (h12 < 1 || h12 > 12 || min < 0 || min > 59) return null;
  if (dt.period !== "AM" && dt.period !== "PM") return null;
  const h24 = dt.period === "AM" ? (h12 === 12 ? 0 : h12) : h12 === 12 ? 12 : h12 + 12;
  return `${dt.date}T${String(h24).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export function formatHourOnBlur(raw: string): string {
  const d = raw.replace(/\D/g, "");
  if (!d) return "";
  const n = Number(d);
  if (n >= 1 && n <= 12) return String(n).padStart(2, "0");
  return d.slice(0, 2);
}

export function formatMinuteOnBlur(raw: string): string {
  const d = raw.replace(/\D/g, "");
  if (!d) return "";
  if (d.length === 1) return `0${d}`;
  return d.slice(0, 2);
}

export function indexToLowerAlpha(index: number): string {
  let n = index;
  let out = "";
  while (n >= 0) {
    out = String.fromCharCode(97 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

export function indexToRoman(index: number): string {
  const presets = ["i", "ii", "iii", "iv", "v", "vi"];
  return presets[index] ?? String(index + 1);
}

/* ------------------------------------------------------------------ */
/* Validation                                                         */
/* ------------------------------------------------------------------ */

function validateDateTimeBlock(
  issues: ValidationIssue[],
  path: string,
  dt: DateTimeDraft,
  label: string,
): string | null {
  const err = (subpath: string, message: string) =>
    issues.push({ path: `${path}.${subpath}`, severity: "error", message });

  if (!dt.date.trim()) {
    err("date", `${label}: select the date.`);
  } else if (!isValidIsoDate(dt.date)) {
    err("date", `${label}: select a valid calendar date.`);
  }

  const hTrim = dt.hour.trim();
  const mTrim = dt.minute.trim();
  if (!hTrim || !mTrim) {
    err("time", `${label}: enter the time (hh:mm).`);
  } else {
    const hValid = /^\d{1,2}$/.test(hTrim) && Number(hTrim) >= 1 && Number(hTrim) <= 12;
    const mValid = /^\d{2}$/.test(mTrim) && Number(mTrim) >= 0 && Number(mTrim) <= 59;
    if (!hValid || !mValid) {
      err("time", `${label}: use a valid 12-hour time (01:00–12:59).`);
    }
  }

  if (dt.period !== "AM" && dt.period !== "PM") {
    err("period", `${label}: select AM or PM.`);
  }

  return composeWallDateTime(dt);
}

export function validatePartII17Draft(draft: CF2PartII_1_to_7_Draft): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const err = (path: string, message: string) =>
    issues.push({ path, severity: "error", message });
  const warn = (path: string, message: string) =>
    issues.push({ path, severity: "warning", message });

  const { item2, item3, item4, item5, item6, item7 } = draft;

  // Item 2: Referral
  if (item2.referred === null) {
    err("item2.referred", "Select NO or YES for referring Health Care Institution.");
  } else if (item2.referred === "YES") {
    if (!item2.name.trim()) {
      err("item2.name", "Enter the name of the referring Health Care Institution.");
    }
    if (item2.zipCode.trim() && !/^\d{4}$/.test(item2.zipCode.trim())) {
      warn("item2.zipCode", "Zip code is usually 4 digits.");
    }
  }

  // Item 3: Confinement Period
  const admittedWall = validateDateTimeBlock(issues, "item3.admitted", item3.admitted, "Date & Time Admitted");
  const dischargedWall = validateDateTimeBlock(
    issues,
    "item3.discharged",
    item3.discharged,
    "Date & Time Discharge",
  );
  if (admittedWall && dischargedWall && dischargedWall < admittedWall) {
    err("item3.discharged.date", "Discharge date and time cannot be earlier than admission date and time.");
  }

  // Item 4: Patient Disposition
  if (!item4.disposition) {
    err("item4.disposition", "Select one patient disposition.");
  } else if (item4.disposition === "EXPIRED") {
    const expiredWall = validateDateTimeBlock(issues, "item4.expired", item4.expired, "Expired date and time");
    if (expiredWall && admittedWall && expiredWall < admittedWall) {
      err("item4.expired.date", "Expired date and time cannot be earlier than admission date and time.");
    }
  } else if (item4.disposition === "TRANSFERRED") {
    if (!item4.transfer.name.trim()) {
      err("item4.transfer.name", "Enter the name of the referral Health Care Institution.");
    }
    if (!item4.transfer.reason.trim()) {
      err("item4.transfer.reason", "Enter the reason/s for referral/transfer.");
    }
    if (item4.transfer.zipCode.trim() && !/^\d{4}$/.test(item4.transfer.zipCode.trim())) {
      warn("item4.transfer.zipCode", "Zip code is usually 4 digits.");
    }
  }

  // Item 5: Type of Accommodation
  if (!item5.accommodation) {
    err("item5.accommodation", "Select the type of accommodation.");
  }

  // Item 6: Admission Diagnosis/es
  if (!item6.admissionDiagnosis.trim()) {
    err("item6.admissionDiagnosis", "Enter the admission diagnosis/es.");
  }

  // Item 7: Discharge Diagnosis/es & Related Procedures
  const admittedIso = isValidIsoDate(item3.admitted.date) ? item3.admitted.date : null;
  const dischargedIso = isValidIsoDate(item3.discharged.date) ? item3.discharged.date : null;

  if (!item7.some((d) => d.description.trim())) {
    err("item7", "Enter at least one discharge diagnosis.");
  }

  item7.forEach((diag) => {
    const hasProc = diag.procedures.some(
      (p) => p.procedure.trim() || p.rvsCode.trim() || p.dateOfProcedure.trim() || p.laterality !== null,
    );
    const hasDiagContent = Boolean(diag.description.trim() || diag.icd10.trim() || hasProc);
    if (hasDiagContent && !diag.description.trim()) {
      err(`item7.${diag.id}.description`, "Enter the diagnosis description.");
    }
    if (diag.description.trim() && !diag.icd10.trim()) {
      warn(`item7.${diag.id}.icd10`, "ICD-10 code is blank.");
    }

    diag.procedures.forEach((proc) => {
      const hasMeta = Boolean(proc.rvsCode.trim() || proc.dateOfProcedure.trim() || proc.laterality !== null);
      if (hasMeta && !proc.procedure.trim()) {
        err(`item7.${diag.id}.procedures.${proc.id}.procedure`, "Enter the related procedure name.");
      }
      if (proc.dateOfProcedure.trim()) {
        if (!isValidIsoDate(proc.dateOfProcedure)) {
          err(
            `item7.${diag.id}.procedures.${proc.id}.dateOfProcedure`,
            "Select a valid calendar date.",
          );
        } else if (
          (admittedIso && proc.dateOfProcedure < admittedIso) ||
          (dischargedIso && proc.dateOfProcedure > dischargedIso)
        ) {
          warn(
            `item7.${diag.id}.procedures.${proc.id}.dateOfProcedure`,
            "Date of procedure is outside the confinement period.",
          );
        }
      }
    });
  });

  return issues;
}

/* ------------------------------------------------------------------ */
/* Normalization for untrusted form payloads                          */
/* ------------------------------------------------------------------ */

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asStr(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function sanitizeDateValue(raw: string): string {
  return raw.trim().slice(0, 10);
}

function normalizeDateTime(input: unknown): DateTimeDraft {
  if (!isPlainObject(input)) return createEmptyDateTime();
  const period = input.period === "AM" || input.period === "PM" ? input.period : null;
  return {
    date: sanitizeDateValue(asStr(input.date)),
    hour: digitsOnly(asStr(input.hour), 2),
    minute: digitsOnly(asStr(input.minute), 2),
    period,
  };
}

function normalizeFacility(input: unknown): ReferralFacilityDraft {
  if (!isPlainObject(input)) return createEmptyReferralFacility();
  return {
    name: normalizeUpper(asStr(input.name)),
    street: normalizeUpper(asStr(input.street)),
    city: normalizeUpper(asStr(input.city)),
    province: normalizeUpper(asStr(input.province)),
    zipCode: digitsOnly(asStr(input.zipCode), 10),
  };
}

function normalizeProcedure(input: unknown, fallbackId: string): RelatedProcedureDraft {
  if (!isPlainObject(input)) return createEmptyRelatedProcedure(fallbackId);
  const laterality =
    input.laterality === "LEFT" || input.laterality === "RIGHT" || input.laterality === "BOTH"
      ? input.laterality
      : null;
  return {
    id: typeof input.id === "string" && input.id ? input.id : fallbackId,
    procedure: asStr(input.procedure).replace(/[\u0000-\u001f]/g, ""),
    rvsCode: normalizeUpper(asStr(input.rvsCode)),
    dateOfProcedure: sanitizeDateValue(asStr(input.dateOfProcedure)),
    laterality,
  };
}

const VALID_DISPOSITIONS = new Set<string>(DISPOSITION_OPTIONS.map((o) => o.value));

export function normalizePartII17Draft(input: unknown): CF2PartII_1_to_7_Draft {
  const base = createEmptyPartII17Draft();
  if (!isPlainObject(input)) return base;

  const rawItem2 = isPlainObject(input.item2) ? input.item2 : {};
  const referred = rawItem2.referred === "YES" || rawItem2.referred === "NO" ? rawItem2.referred : null;
  const item2: Item2ReferralDraft = {
    referred,
    ...normalizeFacility(rawItem2),
  };

  const rawItem3 = isPlainObject(input.item3) ? input.item3 : {};
  const item3 = {
    admitted: normalizeDateTime(rawItem3.admitted),
    discharged: normalizeDateTime(rawItem3.discharged),
  };

  const rawItem4 = isPlainObject(input.item4) ? input.item4 : {};
  const disp = typeof rawItem4.disposition === "string" && VALID_DISPOSITIONS.has(rawItem4.disposition)
    ? (rawItem4.disposition as DispositionCode)
    : null;
  const rawTransfer = isPlainObject(rawItem4.transfer) ? rawItem4.transfer : {};
  const item4: Item4DispositionDraft = {
    disposition: disp,
    expired: normalizeDateTime(rawItem4.expired),
    transfer: {
      ...normalizeFacility(rawTransfer),
      reason: asStr(rawTransfer.reason).replace(/[\u0000-\u001f]/g, ""),
    },
  };

  const rawItem5 = isPlainObject(input.item5) ? input.item5 : {};
  const accommodation =
    rawItem5.accommodation === "PRIVATE" || rawItem5.accommodation === "NON_PRIVATE"
      ? rawItem5.accommodation
      : null;

  const rawItem6 = isPlainObject(input.item6) ? input.item6 : {};
  const admissionDiagnosis = asStr(rawItem6.admissionDiagnosis).replace(/[\u0000-\u001f]/g, "");

  const rawItem7 = Array.isArray(input.item7) ? input.item7.filter(isPlainObject) : [];
  const item7: DischargeDiagnosisDraft[] = rawItem7.map((d, diagIdx) => {
    const diagId = typeof d.id === "string" && d.id ? d.id : `diag-${diagIdx + 1}`;
    const rawProcs = Array.isArray(d.procedures) ? d.procedures.filter(isPlainObject) : [];
    const count = Math.max(PROCEDURES_PER_DIAGNOSIS, rawProcs.length);
    const procedures = Array.from({ length: count }, (_, procIdx) =>
      normalizeProcedure(rawProcs[procIdx], `${diagId}-p${procIdx + 1}`),
    );
    return {
      id: diagId,
      description: asStr(d.description).replace(/[\u0000-\u001f]/g, ""),
      icd10: normalizeUpper(asStr(d.icd10)),
      procedures,
    };
  });

  while (item7.length < MIN_DISCHARGE_DIAGNOSES) {
    item7.push(createEmptyDischargeDiagnosis(`diag-${item7.length + 1}`));
  }

  return {
    item2,
    item3,
    item4,
    item5: { accommodation },
    item6: { admissionDiagnosis },
    item7,
  };
}
