import { getProfessionalSignStatus } from "@/lib/domain/doctors";
import type { ClaimProfessional, PartII, SpecialPackage } from "@/lib/domain/types";
import {
  createEmptyDraft,
  createEmptySpecialConsiderations,
  createProfessionalEntry,
  formatAccreditationNo,
  parseAmount,
  type CF2PartII_8_to_10_Draft,
  type SpecialConsiderationsState,
} from "./part2-8-10";

/**
 * Converts between the encoder's draft (strings, mm-dd-yyyy dates) and the claim's PartII.
 * Item 8's full detail is kept in `partII.item8Details`; `partII.specialConsiderations`
 * is derived from it so the rest of the app can keep reading the package flags.
 */

export function packagesFromItem8(item8: SpecialConsiderationsState): SpecialPackage[] {
  const packages: SpecialPackage[] = [];
  if (item8.repetitive.hemodialysis.checked) packages.push("HEMODIALYSIS");
  if (item8.zBenefit.enabled) packages.push("Z_BENEFIT");
  if (item8.mcp.enabled) packages.push("MCP");
  if (item8.tbDots.enabled) packages.push("TB_DOTS");
  if (item8.animalBite.enabled) packages.push("ANIMAL_BITE");
  if (item8.newborn.enabled) packages.push("NEWBORN_CARE");
  if (item8.hiv.enabled) packages.push("HIV_AIDS");
  return packages;
}

export function item8FromPartII(partII: PartII): SpecialConsiderationsState {
  if (partII.item8Details) return partII.item8Details;
  // Claims created before the encoder (e.g. seed data) only have the package flags.
  const item8 = createEmptySpecialConsiderations();
  const has = (p: SpecialPackage) => partII.specialConsiderations.includes(p);
  item8.repetitive.hemodialysis.checked = has("HEMODIALYSIS");
  item8.zBenefit.enabled = has("Z_BENEFIT");
  item8.mcp.enabled = has("MCP");
  item8.tbDots.enabled = has("TB_DOTS");
  item8.animalBite.enabled = has("ANIMAL_BITE");
  item8.newborn.enabled = has("NEWBORN_CARE");
  item8.hiv.enabled = has("HIV_AIDS");
  return item8;
}

export function draftFromPartII(partII: PartII): CF2PartII_8_to_10_Draft {
  const empty = createEmptyDraft();
  const item10 = partII.professionals.map((pro, index) => ({
    ...createProfessionalEntry(pro.id ?? `pf-${index + 1}`),
    accreditationNo: pro.accreditationNo,
    printedName: pro.name,
    signatureDataUrl: pro.signatureDataUrl ?? "",
    dateSigned: pro.dateSigned ?? "",
    coPayMode: pro.coPay === null ? ("NO_COPAY" as const) : ("WITH_COPAY" as const),
    coPayAmount: pro.coPay === null ? "" : String(pro.coPay),
    signatureStatus: getProfessionalSignStatus(pro),
    signatureMethod: pro.signatureMethod ?? null,
    sentForSignatureAt: pro.sentForSignatureAt ?? null,
    signedByUserId: pro.signedByUserId ?? null,
    signedAt: pro.signedAt ?? null,
    rejectionNote: pro.rejectionNote ?? null,
  }));
  return {
    item8: item8FromPartII(partII),
    item9: {
      firstCaseRate: partII.firstCaseRate ?? "",
      secondCaseRate: partII.secondCaseRate ?? "",
    },
    item10: item10.length > 0 ? item10 : empty.item10,
  };
}

/** Returns a copy of `partII` with items 8 to 10 replaced. Items 1 to 7 are untouched. */
export function applyDraftToPartII(partII: PartII, draft: CF2PartII_8_to_10_Draft): PartII {
  const professionals: ClaimProfessional[] = draft.item10
    .filter((e) => e.accreditationNo.trim() || e.printedName.trim())
    .map((e) => ({
      id: e.id,
      accreditationNo: formatAccreditationNo(e.accreditationNo),
      name: e.printedName.trim(),
      coPay: e.coPayMode === "WITH_COPAY" ? parseAmount(e.coPayAmount) : null,
      signatureDataUrl: e.signatureDataUrl || undefined,
      dateSigned: e.dateSigned || undefined,
      signatureStatus: e.signatureStatus ?? (e.signatureDataUrl || e.dateSigned ? "SIGNED" : "NOT_SENT"),
      signatureMethod: e.signatureMethod ?? null,
      sentForSignatureAt: e.sentForSignatureAt ?? null,
      signedByUserId: e.signedByUserId ?? null,
      signedAt: e.signedAt ?? null,
      rejectionNote: e.rejectionNote ?? null,
    }));
  return {
    ...partII,
    specialConsiderations: packagesFromItem8(draft.item8),
    item8Details: draft.item8,
    firstCaseRate: draft.item9.firstCaseRate.trim() || null,
    secondCaseRate: draft.item9.secondCaseRate.trim() || null,
    professionals,
  };
}
