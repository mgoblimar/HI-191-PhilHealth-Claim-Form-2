import { manilaDateMmDdYyyy } from "@/lib/domain/doctors";
import { computeRow, suggestDiscount, withBenefit } from "@/lib/domain/part-iii-a";
import type {
  ChargeRow,
  Claim,
  ClaimStatus,
  DiscountType,
  PartII,
  PartIIIA,
  SpecialPackage,
} from "@/lib/domain/types";
import { MEMBERS } from "./accounts";
import { DEFAULT_SETTINGS } from "./default-settings";

const DAY_MS = 86_400_000;

/** Used for new drafts, until the Part II pages let the clerk type it in. */
export const EMPTY_PART_II: PartII = {
  referredBy: null,
  admittedAt: null,
  dischargedAt: null,
  disposition: null,
  accommodation: null,
  admissionDiagnosis: "",
  dischargeDiagnoses: [],
  specialConsiderations: [],
  firstCaseRate: null,
  secondCaseRate: null,
  professionals: [],
};

interface Sample {
  member: 1 | 2 | 3 | 4;
  facilityId: "F1" | "F2";
  status: ClaimStatus;
  /** Days before today. */
  discharged: number;
  stay: number;
  diagnosis: [description: string, icd10: string];
  /** Case rates, when they are not the diagnosis itself. */
  rates?: [first: string, second: string | null];
  packages?: SpecialPackage[];
  /** Hospital and professional fees. Left out for claims without Part III-A yet. */
  charges?: [hci: number, pf: number];
  discountType?: DiscountType;
  drugsOutside?: number;
}

const PNEUMONIA: Sample["diagnosis"] = ["Pneumonia, unspecified organism", "J18.9"];
const HYPERTENSION: Sample["diagnosis"] = ["Essential hypertension", "I10"];
const GASTROENTERITIS: Sample["diagnosis"] = ["Infectious gastroenteritis", "A09"];
const DENGUE: Sample["diagnosis"] = ["Dengue fever", "A97.9"];
const DELIVERY: Sample["diagnosis"] = ["Single spontaneous delivery", "O80"];
const KIDNEY: Sample["diagnosis"] = ["Chronic kidney disease, stage 5", "N18.5"];

const SAMPLES: Sample[] = [
  { member: 1, facilityId: "F1", status: "SUBMITTED", discharged: 110, stay: 3, diagnosis: GASTROENTERITIS, charges: [4000, 1800] },
  { member: 3, facilityId: "F1", status: "SUBMITTED", discharged: 96, stay: 4, diagnosis: DENGUE, charges: [9800, 4200], discountType: "PWD" },
  { member: 2, facilityId: "F2", status: "SUBMITTED", discharged: 88, stay: 2, diagnosis: DELIVERY, rates: ["59400", null], packages: ["MCP", "NEWBORN_CARE"], charges: [7200, 4000] },
  { member: 2, facilityId: "F1", status: "SUBMITTED", discharged: 71, stay: 5, diagnosis: PNEUMONIA, charges: [18500, 6000], discountType: "SENIOR" },
  { member: 4, facilityId: "F2", status: "DRAFT", discharged: 64, stay: 5, diagnosis: DENGUE },
  { member: 4, facilityId: "F1", status: "SUBMITTED", discharged: 58, stay: 1, diagnosis: KIDNEY, rates: ["90935", null], packages: ["HEMODIALYSIS"], charges: [3500, 500] },
  { member: 2, facilityId: "F1", status: "DRAFT", discharged: 52, stay: 3, diagnosis: HYPERTENSION },
  { member: 3, facilityId: "F1", status: "APPROVED", discharged: 47, stay: 2, diagnosis: GASTROENTERITIS, charges: [5200, 2000] },
  { member: 1, facilityId: "F2", status: "SUBMITTED", discharged: 40, stay: 4, diagnosis: PNEUMONIA, rates: ["J18.9", "I10"], charges: [16400, 8500] },
  { member: 3, facilityId: "F2", status: "SIGNED", discharged: 33, stay: 1, diagnosis: KIDNEY, rates: ["90935", null], packages: ["HEMODIALYSIS"], charges: [3900, 500] },
  { member: 1, facilityId: "F1", status: "SIGNED", discharged: 24, stay: 2, diagnosis: HYPERTENSION, charges: [6100, 2700] },
  { member: 2, facilityId: "F1", status: "NEEDS_CORRECTION", discharged: 16, stay: 3, diagnosis: DENGUE, charges: [11200, 3800] },
  { member: 2, facilityId: "F2", status: "PENDING_PATIENT_SIGNATURE", discharged: 11, stay: 3, diagnosis: GASTROENTERITIS, charges: [6400, 2600], discountType: "SENIOR" },
  { member: 1, facilityId: "F1", status: "PENDING_PATIENT_SIGNATURE", discharged: 7, stay: 4, diagnosis: PNEUMONIA, charges: [17250, 6500], drugsOutside: 850 },
  { member: 3, facilityId: "F1", status: "DRAFT", discharged: 3, stay: 4, diagnosis: PNEUMONIA },
];

function dayString(now: Date, daysAgo: number): string {
  return new Date(now.getTime() - daysAgo * DAY_MS).toISOString().slice(0, 10);
}

/** Uses the same functions as the app, so the samples always agree with its rules. */
function sampleCharges(sample: Sample, partII: PartII): PartIIIA | null {
  if (!sample.charges) return null;
  const { caseRates, discountRates } = DEFAULT_SETTINGS;
  const discountType = sample.discountType ?? "NONE";
  const row = (actual: number): ChargeRow => ({
    actual,
    discountType,
    discount: suggestDiscount(actual, discountType, discountRates),
    benefit: 0,
    paidByMember: false,
    paidByHmo: false,
    paidByOthers: null,
  });
  const [hci, pf] = sample.charges;
  const charges = withBenefit(
    {
      hciBreakdown: null,
      pfLines: [{ doctor: "Dr. Sample Reyes", amount: pf }],
      hci: row(hci),
      pf: row(pf),
      drugsOutside: sample.drugsOutside ?? null,
      diagnosticsOutside: null,
    },
    partII,
    caseRates,
  );
  const withPayer = (r: ChargeRow) => ({ ...r, paidByMember: computeRow(r).coPay > 0 });
  return { ...charges, hci: withPayer(charges.hci), pf: withPayer(charges.pf) };
}

function samplePartII(sample: Sample, now: Date): PartII {
  const [description, icd10] = sample.diagnosis;
  const [firstCaseRate, secondCaseRate] = sample.rates ?? [icd10, null];
  return {
    ...EMPTY_PART_II,
    admittedAt: `${dayString(now, sample.discharged + sample.stay)}T09:00`,
    dischargedAt: `${dayString(now, sample.discharged)}T14:00`,
    disposition: "IMPROVED",
    accommodation: "NON_PRIVATE",
    admissionDiagnosis: description,
    dischargeDiagnoses: [{ description, icd10, procedure: "", rvsCode: "" }],
    specialConsiderations: sample.packages ?? [],
    firstCaseRate,
    secondCaseRate,
  };
}

const SIGNED_STATUSES: ClaimStatus[] = ["SIGNED", "APPROVED", "SUBMITTED"];

/** Dates are relative to the day the mock database is created, so the filing-limit report has data. */
export function buildSeedClaims(now: Date): Claim[] {
  return SAMPLES.map((sample, index) => {
    const { status } = sample;
    const member = MEMBERS[sample.member - 1];
    const createdByUserId = sample.facilityId === "F1" ? 1 : 2;
    /** Timestamp some days after discharge. */
    const after = (days: number) =>
      new Date(now.getTime() - (sample.discharged - days) * DAY_MS).toISOString();

    const dates = samplePartII(sample, now);
    const partIIIA = sampleCharges(sample, dates);
    const pfCoPay = partIIIA ? computeRow(partIIIA.pf).coPay : 0;
    const isSigned = SIGNED_STATUSES.includes(status);
    const sentAt = status === "DRAFT" ? null : after(2);
    const signedAt = after(3 + (index % 4));
    return {
      id: index + 1,
      seriesNo: `CF2-${String(index + 1).padStart(6, "0")}`,
      facilityId: sample.facilityId,
      memberId: member.id,
      status,
      version: 1,
      partII: {
        ...dates,
        professionals: [
          status === "DRAFT"
            ? {
                id: "pf-1",
                accreditationNo: "1011-000104729-1",
                name: "REYES, SAMPLE, MD",
                coPay: pfCoPay > 0 ? pfCoPay : null,
                signatureStatus: "NOT_SENT",
              }
            : {
                id: "pf-1",
                accreditationNo: "1011-000104729-1",
                name: "REYES, SAMPLE, MD",
                coPay: pfCoPay > 0 ? pfCoPay : null,
                dateSigned: manilaDateMmDdYyyy(sentAt ?? after(1)),
                signatureStatus: "SIGNED",
                signatureMethod: "PORTAL",
                sentForSignatureAt: after(1),
                signedByUserId: 6,
                signedAt: sentAt ?? after(2),
              },
        ],
      },
      partIIIA,
      partIIIB: isSigned
        ? {
            signerType: "PATIENT",
            printedName: [member.firstName, member.middleName, member.lastName, member.extension]
              .filter(Boolean)
              .join(" "),
            signatureStyle: "TYPED",
            signatureFile: null,
            thumbmarkUsed: false,
            assistingHciRep: "",
            relationship: null,
            relationshipOther: "",
            reason: null,
            reasonOther: "",
            method: "PORTAL_ESIGN",
            consentScan: null,
            signedByUserId: sample.member === 2 ? 4 : 3,
            signedAt,
          }
        : null,
      partIV: null,
      correction:
        status === "NEEDS_CORRECTION"
          ? {
              parts: ["HCI_CHARGES", "DISCOUNT"],
              note: "The supplies were charged twice. My senior citizen discount is also missing.",
              reportedAt: after(4),
            }
          : null,
      patientNotice:
        status === "PENDING_PATIENT_SIGNATURE" && sentAt
          ? { message: "This claim is ready for your signature.", at: sentAt }
          : null,
      createdByUserId,
      createdAt: after(1),
      updatedAt: after(2),
      sentAt,
      approvedAt: status === "APPROVED" || status === "SUBMITTED" ? after(8) : null,
      submittedAt: status === "SUBMITTED" ? after(10 + (index % 5) * 3) : null,
    };
  });
}

/** Sample Part II values for the "Fill with sample data" button. */
export function buildSamplePartII(now: Date): PartII {
  return {
    ...EMPTY_PART_II,
    admittedAt: `${dayString(now, 6)}T09:00`,
    dischargedAt: `${dayString(now, 2)}T14:00`,
    disposition: "IMPROVED",
    accommodation: "PRIVATE",
    admissionDiagnosis: "Pneumonia, unspecified organism",
    dischargeDiagnoses: [
      { description: "Pneumonia, unspecified organism", icd10: "J18.9", procedure: "", rvsCode: "" },
      { description: "Essential hypertension", icd10: "I10", procedure: "", rvsCode: "" },
    ],
    firstCaseRate: "J18.9",
    secondCaseRate: "I10",
    professionals: [
      {
        id: "pf-1",
        accreditationNo: "1011-000104729-1",
        name: "REYES, SAMPLE, MD",
        coPay: 2000,
        signatureStatus: "NOT_SENT",
      },
      {
        id: "pf-2",
        accreditationNo: "1022-000209458-2",
        name: "CRUZ, SAMPLE, MD",
        coPay: null,
        signatureStatus: "NOT_SENT",
      },
    ],
  };
}
