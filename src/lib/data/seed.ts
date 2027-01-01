import type { Claim, ClaimStatus, PartII } from "@/lib/domain/types";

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
  member: number;
  facilityId: "F1" | "F2";
  status: ClaimStatus;
  /** Days before today. */
  discharged: number;
  stay: number;
  diagnosis: [description: string, icd10: string];
  partII?: Partial<PartII>;
}

const SAMPLES: Sample[] = [
  { member: 1, facilityId: "F1", status: "DRAFT", discharged: 3, stay: 4, diagnosis: ["Pneumonia, unspecified organism", "J18.9"] },
  { member: 2, facilityId: "F1", status: "DRAFT", discharged: 52, stay: 3, diagnosis: ["Essential hypertension", "I10"] },
  { member: 3, facilityId: "F1", status: "DRAFT", discharged: 47, stay: 2, diagnosis: ["Infectious gastroenteritis", "A09"] },
  { member: 2, facilityId: "F2", status: "DRAFT", discharged: 64, stay: 5, diagnosis: ["Dengue fever", "A97.9"] },
];

function dayString(now: Date, daysAgo: number): string {
  return new Date(now.getTime() - daysAgo * DAY_MS).toISOString().slice(0, 10);
}

/** Dates are relative to the day the mock database is created, so the filing-limit report has data. */
export function buildSeedClaims(now: Date): Claim[] {
  return SAMPLES.map((sample, index) => {
    const at = now.toISOString();
    const [description, icd10] = sample.diagnosis;
    return {
      id: index + 1,
      seriesNo: `CF2-${String(index + 1).padStart(6, "0")}`,
      facilityId: sample.facilityId,
      memberId: `00-00000000${sample.member}-${sample.member}`,
      status: sample.status,
      version: 1,
      partII: {
        ...EMPTY_PART_II,
        admittedAt: `${dayString(now, sample.discharged + sample.stay)}T09:00`,
        dischargedAt: `${dayString(now, sample.discharged)}T14:00`,
        disposition: "IMPROVED",
        accommodation: "NON_PRIVATE",
        admissionDiagnosis: description,
        dischargeDiagnoses: [{ description, icd10, procedure: "", rvsCode: "" }],
        firstCaseRate: icd10,
        professionals: [
          { accreditationNo: "0000-0000001-1", name: "Dr. Sample Reyes", coPay: null },
        ],
        ...sample.partII,
      },
      partIIIA: null,
      partIIIB: null,
      partIV: null,
      correction: null,
      patientNotice: null,
      createdByUserId: sample.facilityId === "F1" ? 1 : 2,
      createdAt: at,
      updatedAt: at,
      sentAt: null,
      approvedAt: null,
      submittedAt: null,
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
      { accreditationNo: "0000-0000001-1", name: "Dr. Sample Reyes", coPay: 2000 },
      { accreditationNo: "0000-0000002-2", name: "Dr. Sample Cruz", coPay: null },
    ],
  };
}
