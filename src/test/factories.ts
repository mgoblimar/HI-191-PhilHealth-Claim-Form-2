import type { Claim, PartII, PartIIIA, PartIIIB } from "@/lib/domain/types";

export const NOW = "2027-01-01T02:00:00.000Z";

export function makePartII(overrides: Partial<PartII> = {}): PartII {
  return {
    referredBy: null,
    admittedAt: "2026-12-10T08:00",
    dischargedAt: "2026-12-14T10:00",
    disposition: "IMPROVED",
    accommodation: "PRIVATE",
    admissionDiagnosis: "Pneumonia",
    dischargeDiagnoses: [
      { description: "Pneumonia", icd10: "J18.9", procedure: "", rvsCode: "" },
    ],
    specialConsiderations: [],
    firstCaseRate: "J18.9",
    secondCaseRate: null,
    professionals: [],
    ...overrides,
  };
}

export function makePartIIIA(overrides: Partial<PartIIIA> = {}): PartIIIA {
  const row = {
    actual: 10000,
    discountType: "NONE" as const,
    discount: 0,
    benefit: 10000,
    paidByMember: false,
    paidByHmo: false,
    paidByOthers: null,
  };
  return {
    hciBreakdown: null,
    pfLines: null,
    hci: row,
    pf: row,
    drugsOutside: null,
    diagnosticsOutside: null,
    ...overrides,
  };
}

export function makePartIIIB(overrides: Partial<PartIIIB> = {}): PartIIIB {
  return {
    signerType: "PATIENT",
    printedName: "ANA SAMPLE",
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
    signedByUserId: 3,
    signedAt: NOW,
    ...overrides,
  };
}

export function makeClaim(overrides: Partial<Claim> = {}): Claim {
  return {
    id: 1,
    seriesNo: "CF2-0001",
    facilityId: "F1",
    memberId: "M1",
    status: "DRAFT",
    version: 1,
    partII: makePartII(),
    partIIIA: makePartIIIA(),
    partIIIB: null,
    partIV: null,
    correction: null,
    patientNotice: null,
    createdByUserId: 1,
    createdAt: NOW,
    updatedAt: NOW,
    sentAt: null,
    approvedAt: null,
    submittedAt: null,
    ...overrides,
  };
}
