import type { Diagnosis, PartII, RelatedProcedure } from "@/lib/domain/types";
import {
  DISPOSITION_OPTIONS,
  MIN_DISCHARGE_DIAGNOSES,
  PROCEDURES_PER_DIAGNOSIS,
  composeWallDateTime,
  createEmptyDischargeDiagnosis,
  createEmptyPartII17Draft,
  createEmptyRelatedProcedure,
  isValidIsoDate,
  normalizeUpper,
  splitWallDateTime,
  type CF2PartII_1_to_7_Draft,
  type DispositionCode,
} from "./part2-1-7";

const VALID_DISPOSITIONS = new Set<string>(DISPOSITION_OPTIONS.map((o) => o.value));

function mapDisposition(value: string | null): DispositionCode | null {
  if (!value) return null;
  const upper = value.trim().toUpperCase();
  if (VALID_DISPOSITIONS.has(upper)) return upper as DispositionCode;
  if (upper === "HAMA" || upper === "DAMA") return "HOME_DAMA";
  return null;
}

/** Converts `PartII` into the Stage 2.1 form draft, padding Item 7 to at least a./b. and i./ii./iii. */
export function partII17DraftFromPartII(partII: PartII): CF2PartII_1_to_7_Draft {
  const base = createEmptyPartII17Draft();

  // Item 2: infer YES/NO cleanly while leaving a brand-new empty claim unselected.
  let referred: "YES" | "NO" | null = null;
  if (partII.wasReferred === true || Boolean(partII.referralDetails) || Boolean(partII.referredBy)) {
    referred = "YES";
  } else if (partII.wasReferred === false || partII.admittedAt !== null || partII.dischargedAt !== null) {
    referred = "NO";
  }

  const referral = partII.referralDetails;
  const item2 = {
    referred,
    name: referral?.name ?? partII.referredBy ?? "",
    street: referral?.street ?? "",
    city: referral?.city ?? "",
    province: referral?.province ?? "",
    zipCode: referral?.zipCode ?? "",
  };

  // Item 3
  const item3 = {
    admitted: splitWallDateTime(partII.admittedAt),
    discharged: splitWallDateTime(partII.dischargedAt),
  };

  // Item 4
  const disposition = mapDisposition(partII.disposition);
  const transfer = partII.transferDetails;
  const item4 = {
    disposition,
    expired: disposition === "EXPIRED" ? splitWallDateTime(partII.expiredAt) : base.item4.expired,
    transfer:
      disposition === "TRANSFERRED" && transfer
        ? {
            name: transfer.name,
            street: transfer.street,
            city: transfer.city,
            province: transfer.province,
            zipCode: transfer.zipCode,
            reason: transfer.reason,
          }
        : base.item4.transfer,
  };

  // Item 7
  const mappedDiagnoses = partII.dischargeDiagnoses.map((d, diagIdx) => {
    const diagId = `diag-${diagIdx + 1}`;
    const sourceProcs: RelatedProcedure[] =
      d.procedures && d.procedures.length > 0
        ? d.procedures
        : d.procedure || d.rvsCode
          ? [
              {
                procedure: d.procedure,
                rvsCode: d.rvsCode,
                dateOfProcedure: null,
                laterality: null,
              },
            ]
          : [];

    const count = Math.max(PROCEDURES_PER_DIAGNOSIS, sourceProcs.length);
    const procedures = Array.from({ length: count }, (_, procIdx) => {
      const p = sourceProcs[procIdx];
      const procId = `${diagId}-p${procIdx + 1}`;
      if (!p) return createEmptyRelatedProcedure(procId);
      return {
        id: procId,
        procedure: p.procedure,
        rvsCode: p.rvsCode,
        dateOfProcedure: p.dateOfProcedure ?? "",
        laterality: p.laterality ?? null,
      };
    });

    return {
      id: diagId,
      description: d.description,
      icd10: d.icd10,
      procedures,
    };
  });

  while (mappedDiagnoses.length < MIN_DISCHARGE_DIAGNOSES) {
    mappedDiagnoses.push(createEmptyDischargeDiagnosis(`diag-${mappedDiagnoses.length + 1}`));
  }

  return {
    item2,
    item3,
    item4,
    item5: { accommodation: partII.accommodation },
    item6: { admissionDiagnosis: partII.admissionDiagnosis },
    item7: mappedDiagnoses,
  };
}

/** Returns a copy of `partII` with items 1 to 7 replaced. Items 8 to 10 are untouched. */
export function applyPartII17DraftToPartII(partII: PartII, draft: CF2PartII_1_to_7_Draft): PartII {
  const isReferred = draft.item2.referred === "YES";
  const referralDetails = isReferred
    ? {
        name: normalizeUpper(draft.item2.name.trim()),
        street: normalizeUpper(draft.item2.street.trim()),
        city: normalizeUpper(draft.item2.city.trim()),
        province: normalizeUpper(draft.item2.province.trim()),
        zipCode: draft.item2.zipCode.trim(),
      }
    : null;

  const admittedAt = composeWallDateTime(draft.item3.admitted);
  const dischargedAt = composeWallDateTime(draft.item3.discharged);
  const disposition = draft.item4.disposition;
  const expiredAt = disposition === "EXPIRED" ? composeWallDateTime(draft.item4.expired) : null;
  const transferDetails =
    disposition === "TRANSFERRED"
      ? {
          name: normalizeUpper(draft.item4.transfer.name.trim()),
          street: normalizeUpper(draft.item4.transfer.street.trim()),
          city: normalizeUpper(draft.item4.transfer.city.trim()),
          province: normalizeUpper(draft.item4.transfer.province.trim()),
          zipCode: draft.item4.transfer.zipCode.trim(),
          reason: draft.item4.transfer.reason.trim(),
        }
      : null;

  const dischargeDiagnoses: Diagnosis[] = draft.item7
    .filter(
      (d) =>
        d.description.trim() ||
        d.icd10.trim() ||
        d.procedures.some((p) => p.procedure.trim() || p.rvsCode.trim() || p.dateOfProcedure.trim()),
    )
    .map((d) => {
      const procedures: RelatedProcedure[] = d.procedures
        .filter(
          (p) =>
            p.procedure.trim() ||
            p.rvsCode.trim() ||
            p.dateOfProcedure.trim() ||
            p.laterality !== null,
        )
        .map((p) => ({
          procedure: p.procedure.trim(),
          rvsCode: normalizeUpper(p.rvsCode.trim()),
          dateOfProcedure: isValidIsoDate(p.dateOfProcedure) ? p.dateOfProcedure : null,
          laterality: p.laterality,
        }));

      const firstProc = procedures[0];
      const baseDiag: Diagnosis = {
        description: d.description.trim(),
        icd10: normalizeUpper(d.icd10.trim()),
        procedure: firstProc?.procedure ?? "",
        rvsCode: firstProc?.rvsCode ?? "",
      };
      if (procedures.length > 0) {
        baseDiag.procedures = procedures;
      }
      return baseDiag;
    });

  const next: PartII = {
    ...partII,
    referredBy: isReferred ? referralDetails!.name : null,
    admittedAt,
    dischargedAt,
    disposition,
    accommodation: draft.item5.accommodation,
    admissionDiagnosis: draft.item6.admissionDiagnosis.trim(),
    dischargeDiagnoses,
  };

  if (isReferred) {
    next.wasReferred = true;
    next.referralDetails = referralDetails;
  } else {
    if (partII.wasReferred !== undefined) next.wasReferred = false;
    else delete next.wasReferred;
    if (partII.referralDetails !== undefined) next.referralDetails = null;
    else delete next.referralDetails;
  }

  if (expiredAt) {
    next.expiredAt = expiredAt;
  } else if (partII.expiredAt !== undefined) {
    next.expiredAt = null;
  } else {
    delete next.expiredAt;
  }

  if (transferDetails) {
    next.transferDetails = transferDetails;
  } else if (partII.transferDetails !== undefined) {
    next.transferDetails = null;
  } else {
    delete next.transferDetails;
  }

  return next;
}
