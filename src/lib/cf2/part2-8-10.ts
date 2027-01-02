/**
 * CF-2 (Rev. Sept 2018) Part II, Items 8–10: data model, defaults, helpers, validation.
 *
 * Pure TypeScript (no React) so the parent app / backend mapping can import it freely.
 * The encoder component re-exports the public interfaces.
 */

/* ------------------------------------------------------------------ */
/* Constants                                                          */
/* ------------------------------------------------------------------ */

export const DATE_FORMAT_LABEL = "mm-dd-yyyy";

export const REPETITIVE_PROCEDURES = [
  { key: "hemodialysis", label: "Hemodialysis" },
  { key: "peritonealDialysis", label: "Peritoneal Dialysis" },
  { key: "bloodTransfusion", label: "Blood Transfusion" },
  { key: "brachytherapy", label: "Brachytherapy" },
  { key: "chemotherapy", label: "Chemotherapy" },
  { key: "radiotherapyLinac", label: "Radiotherapy (LINAC)" },
  { key: "radiotherapyCobalt", label: "Radiotherapy (COBALT)" },
  { key: "simpleDebridement", label: "Simple Debridement" },
] as const;

export type RepetitiveProcedureKey = (typeof REPETITIVE_PROCEDURES)[number]["key"];

export const NEWBORN_CARE_ITEMS = [
  { key: "immediateDrying", label: "Immediate drying of newborn" },
  { key: "timelyCordClamping", label: "Timely cord clamping" },
  { key: "earlySkinToSkin", label: "Early skin-to-skin contact" },
  { key: "eyeProphylaxis", label: "Eye Prophylaxis" },
  { key: "weighing", label: "Weighing of the newborn" },
  { key: "bcgVaccination", label: "BCG vaccination" },
  { key: "vitaminK", label: "Vitamin K administration" },
  { key: "hepatitisBVaccination", label: "Hepatitis B vaccination" },
  {
    key: "nonSeparation",
    label: "Non-separation of mother/baby for early breastfeeding initiation",
  },
] as const;

export type NewbornCareItemKey = (typeof NEWBORN_CARE_ITEMS)[number]["key"];

export const MCP_VISIT_COUNT = 4;

/* ------------------------------------------------------------------ */
/* Public interfaces                                                  */
/* ------------------------------------------------------------------ */

export interface RepetitiveProcedureState {
  checked: boolean;
  /** Chemotherapy only: cycle number, written with the session dates (e.g. "CYCLE 1: 01-01-2014, 01-08-2014"). */
  cycleNo?: string;
  /** Session dates, `mm-dd-yyyy`. */
  dates: string[];
}

export type TbDotsPhase = "INTENSIVE" | "MAINTENANCE";

export interface SpecialConsiderationsState {
  /** 8.a */
  repetitive: Record<RepetitiveProcedureKey, RepetitiveProcedureState>;
  /** 8.b */
  zBenefit: { enabled: boolean; code: string };
  /** 8.c — always exactly 4 slots (pre-natal check-up dates, `mm-dd-yyyy`). */
  mcp: { enabled: boolean; dates: string[] };
  /** 8.d */
  tbDots: { enabled: boolean; phase: TbDotsPhase | null };
  /** 8.e — all dates `mm-dd-yyyy`. */
  animalBite: {
    enabled: boolean;
    day0Arv: string;
    day3Arv: string;
    day7Arv: string;
    rig: string;
    othersEnabled: boolean;
    othersSpecify: string;
  };
  /** 8.f */
  newborn: {
    enabled: boolean;
    essentialNewbornCare: {
      enabled: boolean;
      items: Record<NewbornCareItemKey, boolean>;
    };
    hearingScreening: boolean;
    newbornScreening: { enabled: boolean; labNumber: string };
  };
  /** 8.g — `laboratoryNumber` mirrors the printed form; `notes` is a placeholder for backend mapping. */
  hiv: { enabled: boolean; laboratoryNumber: string; notes: string };
}

export interface PhilHealthBenefitsState {
  /** 9.a — ICD-10 or RVS code */
  firstCaseRate: string;
  /** 9.b (printed "2.") — optional */
  secondCaseRate: string;
}

export type CoPayMode = "NO_COPAY" | "WITH_COPAY";

import type {
  ProfessionalSignMethod,
  ProfessionalSignStatus,
} from "@/lib/domain/types";

export interface ProfessionalFeeEntry {
  id: string;
  /** `####-#########-#` */
  accreditationNo: string;
  /** Signature over printed name (uppercase). */
  printedName: string;
  /** Hand-drawn signature as a PNG data URL (empty string = not signed). */
  signatureDataUrl: string;
  /** `mm-dd-yyyy` */
  dateSigned: string;
  coPayMode: CoPayMode | null;
  /** Numeric string, PHP. Only meaningful when `coPayMode === "WITH_COPAY"`. */
  coPayAmount: string;
  signatureStatus?: ProfessionalSignStatus;
  signatureMethod?: ProfessionalSignMethod | null;
  sentForSignatureAt?: string | null;
  signedByUserId?: number | null;
  signedAt?: string | null;
  rejectionNote?: string | null;
}

export interface CF2PartII_8_to_10_Draft {
  item8: SpecialConsiderationsState;
  item9: PhilHealthBenefitsState;
  item10: ProfessionalFeeEntry[];
}

export interface ValidationIssue {
  /** Dot path, e.g. `item10.pf-1.dateSigned`. Used by the UI to place inline messages. */
  path: string;
  severity: "error" | "warning";
  message: string;
}

/* ------------------------------------------------------------------ */
/* Factories                                                          */
/* ------------------------------------------------------------------ */

export function createProfessionalEntry(id?: string): ProfessionalFeeEntry {
  return {
    id: id ?? `pf-${globalThis.crypto.randomUUID()}`,
    accreditationNo: "",
    printedName: "",
    signatureDataUrl: "",
    dateSigned: "",
    coPayMode: null,
    coPayAmount: "",
    signatureStatus: "NOT_SENT",
    signatureMethod: null,
    sentForSignatureAt: null,
    signedByUserId: null,
    signedAt: null,
    rejectionNote: null,
  };
}

export function createEmptySpecialConsiderations(): SpecialConsiderationsState {
  const repetitive = Object.fromEntries(
    REPETITIVE_PROCEDURES.map((p) => [
      p.key,
      p.key === "chemotherapy"
        ? { checked: false, dates: [], cycleNo: "" }
        : { checked: false, dates: [] },
    ]),
  ) as unknown as Record<RepetitiveProcedureKey, RepetitiveProcedureState>;
  const items = Object.fromEntries(
    NEWBORN_CARE_ITEMS.map((i) => [i.key, false]),
  ) as Record<NewbornCareItemKey, boolean>;

  return {
    repetitive,
    zBenefit: { enabled: false, code: "" },
    mcp: { enabled: false, dates: Array.from({ length: MCP_VISIT_COUNT }, () => "") },
    tbDots: { enabled: false, phase: null },
    animalBite: {
      enabled: false,
      day0Arv: "",
      day3Arv: "",
      day7Arv: "",
      rig: "",
      othersEnabled: false,
      othersSpecify: "",
    },
    newborn: {
      enabled: false,
      essentialNewbornCare: { enabled: false, items },
      hearingScreening: false,
      newbornScreening: { enabled: false, labNumber: "" },
    },
    hiv: { enabled: false, laboratoryNumber: "", notes: "" },
  };
}

export function createEmptyDraft(): CF2PartII_8_to_10_Draft {
  return {
    item8: createEmptySpecialConsiderations(),
    item9: { firstCaseRate: "", secondCaseRate: "" },
    item10: [1, 2, 3].map((n) => createProfessionalEntry(`pf-${n}`)),
  };
}

export function createSampleDraft(): CF2PartII_8_to_10_Draft {
  const d = createEmptyDraft();
  d.item8.repetitive.hemodialysis = {
    checked: true,
    dates: ["03-04-2026", "03-06-2026", "03-08-2026"],
  };
  d.item8.repetitive.chemotherapy = { checked: true, dates: ["03-05-2026"], cycleNo: "1" };
  d.item8.zBenefit = { enabled: true, code: "Z-ABC-01" };
  d.item8.mcp = {
    enabled: true,
    dates: ["01-10-2026", "02-07-2026", "03-07-2026", "04-04-2026"],
  };
  d.item8.tbDots = { enabled: true, phase: "INTENSIVE" };
  d.item8.animalBite = {
    enabled: true,
    day0Arv: "03-01-2026",
    day3Arv: "03-04-2026",
    day7Arv: "03-08-2026",
    rig: "03-01-2026",
    othersEnabled: true,
    othersSpecify: "BOOSTER DOSE",
  };
  d.item8.newborn = {
    enabled: true,
    essentialNewbornCare: {
      enabled: true,
      items: Object.fromEntries(NEWBORN_CARE_ITEMS.map((i) => [i.key, true])) as Record<
        NewbornCareItemKey,
        boolean
      >,
    },
    hearingScreening: true,
    newbornScreening: { enabled: true, labNumber: "NBS-2026-000123" },
  };
  d.item8.hiv = { enabled: true, laboratoryNumber: "HIV-55821", notes: "SAMPLE NOTE" };
  d.item9 = { firstCaseRate: "J18.9", secondCaseRate: "" };
  d.item10 = [
    {
      id: "pf-1",
      accreditationNo: "1234-123456789-1",
      printedName: "DELA CRUZ, JUAN A., MD",
      signatureDataUrl: "",
      dateSigned: "03-10-2026",
      coPayMode: "NO_COPAY",
      coPayAmount: "",
    },
    {
      id: "pf-2",
      accreditationNo: "2345-234567890-2",
      printedName: "SANTOS, MARIA B., MD",
      signatureDataUrl: "",
      dateSigned: "03-10-2026",
      coPayMode: "WITH_COPAY",
      coPayAmount: "1500.50",
    },
    {
      id: "pf-3",
      accreditationNo: "3456-345678901-3",
      printedName: "REYES, PEDRO C., MD",
      signatureDataUrl: "",
      dateSigned: "03-11-2026",
      coPayMode: "WITH_COPAY",
      coPayAmount: "750",
    },
  ];
  return d;
}

/* ------------------------------------------------------------------ */
/* Input normalizers                                                  */
/* ------------------------------------------------------------------ */

/** Digits-only input -> `mm-dd-yyyy` with auto dashes (max 8 digits). */
export function formatDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}

/** Digits-only -> `####-#########-#` with auto dashes. */
export function formatAccreditationNo(raw: string): string {
  const d = raw.replace(/\D/g, "").slice(0, 14);
  if (d.length <= 4) return d;
  if (d.length <= 13) return `${d.slice(0, 4)}-${d.slice(4)}`;
  return `${d.slice(0, 4)}-${d.slice(4, 13)}-${d.slice(13)}`;
}

/** Uppercase + strip control chars; keeps punctuation used in names/codes. */
export function normalizeUpper(raw: string): string {
  return raw.toUpperCase().replace(/[\u0000-\u001f]/g, "");
}

/** Numeric PHP amount string: digits, one dot, max 2 decimals. */
export function sanitizeAmount(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const [whole, ...rest] = cleaned.split(".");
  if (rest.length === 0) return whole;
  return `${whole}.${rest.join("").slice(0, 2)}`;
}

/* ------------------------------------------------------------------ */
/* Date / money helpers                                               */
/* ------------------------------------------------------------------ */

const DATE_RE = /^(\d{2})-(\d{2})-(\d{4})$/;

export function isValidMmDdYyyy(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const month = Number(m[1]);
  const day = Number(m[2]);
  const year = Number(m[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(year, month, 0).getDate();
  return day <= daysInMonth;
}

export function dateFormatError(value: string): string | null {
  if (!value) return null;
  return isValidMmDdYyyy(value) ? null : `Use a valid date in ${DATE_FORMAT_LABEL} format`;
}

/** `mm-dd-yyyy` -> sortable `yyyymmdd` (call only with valid dates). */
export function dateSortKey(value: string): string {
  return `${value.slice(6, 10)}${value.slice(0, 2)}${value.slice(3, 5)}`;
}

export function parseAmount(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Sum of declared co-pays (only entries set to "With co-pay" with a numeric amount). */
export function computeTotalCoPay(entries: ProfessionalFeeEntry[]): number {
  return entries.reduce((sum, e) => {
    if (e.coPayMode !== "WITH_COPAY") return sum;
    return sum + (parseAmount(e.coPayAmount) ?? 0);
  }, 0);
}

export function formatPhp(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/* ------------------------------------------------------------------ */
/* Validation (client-side, non-blocking)                             */
/* ------------------------------------------------------------------ */

export function validateDraft(draft: CF2PartII_8_to_10_Draft): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const err = (path: string, message: string) =>
    issues.push({ path, severity: "error", message });
  const warn = (path: string, message: string) =>
    issues.push({ path, severity: "warning", message });
  const checkDate = (path: string, value: string) => {
    const m = dateFormatError(value);
    if (m) err(path, m);
  };

  const { item8, item9, item10 } = draft;

  // 8.a
  for (const { key, label } of REPETITIVE_PROCEDURES) {
    const p = item8.repetitive[key];
    if (!p.checked) continue;
    if (p.dates.length === 0) warn(`item8.repetitive.${key}`, `${label}: no session dates listed`);
    p.dates.forEach((d, i) => checkDate(`item8.repetitive.${key}.dates.${i}`, d));
    if (key === "chemotherapy" && !p.cycleNo?.trim()) {
      warn("item8.repetitive.chemotherapy.cycleNo", "Chemotherapy: write the cycle number with the session dates");
    }
  }
  // 8.b
  if (item8.zBenefit.enabled && !item8.zBenefit.code.trim()) {
    warn("item8.zBenefit.code", "Z-Benefit Package Code is blank");
  }
  // 8.c
  if (item8.mcp.enabled) {
    item8.mcp.dates.forEach((d, i) => checkDate(`item8.mcp.dates.${i}`, d));
    if (item8.mcp.dates.some((d) => !d.trim())) {
      warn("item8.mcp", "MCP Package: fewer than 4 pre-natal check-up dates entered");
    }
    const valid = item8.mcp.dates.filter((d) => isValidMmDdYyyy(d)).map(dateSortKey);
    if (valid.some((k, i) => i > 0 && k < valid[i - 1])) {
      warn("item8.mcp.order", "MCP Package: dates should run earliest (1st) to latest (last)");
    }
  }
  // 8.d
  if (item8.tbDots.enabled && !item8.tbDots.phase) {
    warn("item8.tbDots.phase", "TB DOTS: select Intensive or Maintenance phase");
  }
  // 8.e
  if (item8.animalBite.enabled) {
    const a = item8.animalBite;
    checkDate("item8.animalBite.day0Arv", a.day0Arv);
    checkDate("item8.animalBite.day3Arv", a.day3Arv);
    checkDate("item8.animalBite.day7Arv", a.day7Arv);
    checkDate("item8.animalBite.rig", a.rig);
    if (a.othersEnabled && !a.othersSpecify.trim()) {
      warn("item8.animalBite.othersSpecify", "Others (Specify) is blank");
    }
  }
  // 8.f
  if (item8.newborn.enabled && item8.newborn.newbornScreening.enabled) {
    if (!item8.newborn.newbornScreening.labNumber.trim()) {
      warn("item8.newborn.labNumber", "Newborn Screening: Laboratory Number is blank");
    }
  }

  // 9
  if (item8.tbDots.enabled && item9.secondCaseRate.trim()) {
    warn("item9.secondCaseRate", "TB DOTS: no claim for a second case rate");
  }
  if (!item9.firstCaseRate.trim()) {
    warn("item9.firstCaseRate", "First Case Rate ICD-10/RVS code is blank");
  }

  // 10
  const accRe = /^\d{4}-\d{9}-\d$/;
  item10.forEach((e, i) => {
    const base = `item10.${e.id}`;
    const n = i + 1;
    if (e.accreditationNo && !accRe.test(e.accreditationNo)) {
      err(`${base}.accreditationNo`, "Expected ####-#########-#");
    }
    checkDate(`${base}.dateSigned`, e.dateSigned);
    if (e.coPayMode === "WITH_COPAY") {
      const amt = parseAmount(e.coPayAmount);
      if (amt === null) err(`${base}.coPayAmount`, "Co-pay amount is required");
      else if (amt <= 0) err(`${base}.coPayAmount`, "Co-pay amount must be greater than 0");
    }
    const touched =
      e.accreditationNo || e.printedName || e.dateSigned || e.coPayMode !== null;
    if (touched && !e.coPayMode) {
      warn(`${base}.coPayMode`, `Professional #${n}: select a co-pay option`);
    }
  });

  return issues;
}

/* ------------------------------------------------------------------ */
/* Persistence helper                                                 */
/* ------------------------------------------------------------------ */

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function mergeWithDefaults(defaults: unknown, stored: unknown): unknown {
  if (isPlainObject(defaults)) {
    if (!isPlainObject(stored)) return defaults;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(defaults)) out[k] = mergeWithDefaults(defaults[k], stored[k]);
    return out;
  }
  if (Array.isArray(defaults)) return Array.isArray(stored) ? stored : defaults;
  if (defaults === null) return stored === undefined ? null : stored;
  return typeof stored === typeof defaults ? stored : defaults;
}

/** Tolerant loader for drafts saved by an older/newer schema (e.g. from localStorage). */
export function normalizeDraft(input: unknown): CF2PartII_8_to_10_Draft {
  const base = createEmptyDraft();
  if (!isPlainObject(input)) return base;
  const merged = mergeWithDefaults(
    { item8: base.item8, item9: base.item9 },
    { item8: input.item8, item9: input.item9 },
  ) as Pick<CF2PartII_8_to_10_Draft, "item8" | "item9">;

  const mcp = merged.item8.mcp.dates;
  merged.item8.mcp.dates = Array.from({ length: MCP_VISIT_COUNT }, (_, i) =>
    typeof mcp[i] === "string" ? mcp[i] : "",
  );

  const rawPf = Array.isArray(input.item10) ? input.item10 : base.item10;
  const item10 = rawPf.filter(isPlainObject).map((e, i) => ({
    ...createProfessionalEntry(typeof e.id === "string" ? e.id : `pf-restored-${i}`),
    ...(mergeWithDefaults(createProfessionalEntry("x"), e) as ProfessionalFeeEntry),
    id: typeof e.id === "string" ? e.id : `pf-restored-${i}`,
  }));

  return { ...merged, item10: item10.length > 0 ? item10 : base.item10 };
}
