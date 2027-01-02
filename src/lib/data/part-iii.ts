import "server-only";
import { validateConsent, type ConsentInput } from "@/lib/domain/consent";
import { computeRow, sumAmounts, validatePartIIIA, withBenefit } from "@/lib/domain/part-iii-a";
import type {
  ChargeRow,
  Claim,
  Member,
  PartIIIA,
  PartIIIB,
  ReportablePart,
  Settings,
  User,
} from "@/lib/domain/types";
import { editClaim, reportProblem, sendToPatient, signClaim, WorkflowError } from "@/lib/domain/workflow";
import { MEMBERS } from "./accounts";
import { changeClaim, editAudit, getClaim, requireClerk } from "./claims";
import { readDb, updateDb, withAudit } from "./store";
import { saveUpload } from "./uploads";

export function getSettings(): Settings {
  return readDb().settings;
}

export function updateSettings(
  user: User,
  patch: Partial<Pick<Settings, "signatureStyle" | "discountRates">>,
): void {
  if (user.role !== "ADMIN") throw new WorkflowError("Only the administrator can change settings.");
  const now = new Date().toISOString();
  updateDb((db) =>
    withAudit({ ...db, settings: { ...db.settings, ...patch } }, user, null, ["SETTINGS_CHANGED"], now),
  );
}

/** Name in signing order, as printed over a signature. */
export function signingName(member: Member): string {
  return [member.firstName, member.middleName, member.lastName, member.extension]
    .filter(Boolean)
    .join(" ");
}

function withoutUnusedPayer(row: ChargeRow): ChargeRow {
  if (computeRow(row).coPay > 0) return row;
  return { ...row, paidByMember: false, paidByHmo: false, paidByOthers: null };
}

/** Recomputes everything the clerk does not type: totals, benefit and unused payers. */
function normalize(input: PartIIIA, claim: Claim, settings: Settings): PartIIIA {
  const { hciBreakdown, pfLines } = input;
  const totals: PartIIIA = {
    ...input,
    hci: {
      ...input.hci,
      actual: hciBreakdown ? sumAmounts(Object.values(hciBreakdown)) : input.hci.actual,
    },
    pf: {
      ...input.pf,
      actual: pfLines ? sumAmounts(pfLines.map((line) => line.amount)) : input.pf.actual,
    },
  };
  const result = withBenefit(totals, claim.partII, settings.caseRates);
  return { ...result, hci: withoutUnusedPayer(result.hci), pf: withoutUnusedPayer(result.pf) };
}

export function savePartIIIA(
  user: User,
  id: number,
  version: number,
  input: PartIIIA,
  { send }: { send: boolean },
): Claim {
  requireClerk(user);
  const settings = getSettings();
  return changeClaim(user, id, version, (claim, now) => {
    const partIIIA = normalize(input, claim, settings);
    const edited = editClaim(claim, { partIIIA }, now);
    const audit = editAudit(claim, edited.claim, edited.signatureCleared);
    if (!send) return { claim: edited.claim, audit };

    const [problem] = Object.values(validatePartIIIA(partIIIA));
    if (problem) throw new WorkflowError(problem);
    return { claim: sendToPatient(edited.claim, now), audit: [...audit, "CLAIM_SENT_FOR_SIGNATURE"] };
  });
}

function requirePatient(user: User): Member {
  const member = MEMBERS.find((m) => m.id === user.memberId);
  if (user.role !== "PATIENT" || !member) {
    throw new WorkflowError("Only the patient can do this.");
  }
  return member;
}

/** Clears answers that do not apply to this kind of signer. */
function cleanConsent(input: ConsentInput): ConsentInput {
  const isRepresentative = input.signerType === "REPRESENTATIVE";
  return {
    signerType: input.signerType,
    printedName: input.printedName.trim(),
    thumbmarkUsed: input.thumbmarkUsed,
    assistingHciRep: input.thumbmarkUsed ? input.assistingHciRep.trim() : "",
    relationship: isRepresentative ? input.relationship : null,
    relationshipOther:
      isRepresentative && input.relationship === "OTHERS" ? input.relationshipOther.trim() : "",
    reason: isRepresentative ? input.reason : null,
    reasonOther: isRepresentative && input.reason === "OTHER" ? input.reasonOther.trim() : "",
  };
}

export type PortalSignature =
  | { style: "TYPED"; typedName: string }
  | { style: "PAD"; image: Buffer };

const comparable = (name: string) => name.trim().replace(/\s+/g, " ").toUpperCase();

function checkSignature(signature: PortalSignature | null, printedName: string): PortalSignature {
  if (!signature) throw new WorkflowError("Add your signature.");
  if (signature.style !== getSettings().signatureStyle) {
    throw new WorkflowError("The way to sign has changed. Reload the page and sign again.");
  }
  if (signature.style === "TYPED" && comparable(signature.typedName) !== comparable(printedName)) {
    throw new WorkflowError(`Type the name exactly as printed: ${printedName}.`);
  }
  return signature;
}

export function signAsPatient(
  user: User,
  id: number,
  version: number,
  input: ConsentInput,
  signature: PortalSignature | null,
): Claim {
  const member = requirePatient(user);
  return changeClaim(user, id, version, (claim, now) => {
    const consent = cleanConsent(
      input.signerType === "REPRESENTATIVE" ? input : { ...input, printedName: signingName(member) },
    );
    const problem = validateConsent(consent);
    if (problem) throw new WorkflowError(problem);
    // Someone unable to write puts a thumbmark on the printed form instead.
    const checked = consent.thumbmarkUsed ? null : checkSignature(signature, consent.printedName);

    const partIIIB: PartIIIB = {
      ...consent,
      signatureStyle: checked?.style ?? null,
      signatureFile: null,
      method: "PORTAL_ESIGN",
      consentScan: null,
      signedByUserId: user.id,
      signedAt: now,
    };
    const signed = signClaim(claim, partIIIB, now);
    // Saved last, so a refused signature leaves no file behind.
    const signatureFile = checked?.style === "PAD" ? saveUpload(checked.image, ["png"]) : null;
    return {
      claim: { ...signed, partIIIB: { ...partIIIB, signatureFile } },
      audit: ["PATIENT_SIGNED_III_B"],
    };
  });
}

/** For patients who cannot use the portal: a scan of the signed form, or a named representative. */
export function recordConsent(
  user: User,
  id: number,
  version: number,
  input: ConsentInput,
  scan: Buffer | null,
): Claim {
  requireClerk(user);
  const consent = cleanConsent(input);
  const problem = validateConsent(consent);
  if (problem) throw new WorkflowError(problem);
  if (!scan && consent.signerType !== "REPRESENTATIVE") {
    throw new WorkflowError("Without a scan, only an authorized representative can be recorded.");
  }
  return changeClaim(user, id, version, (claim, now) => {
    const partIIIB: PartIIIB = {
      ...consent,
      signatureStyle: null,
      signatureFile: null,
      method: scan ? "CLERK_UPLOAD" : "CLERK_MANUAL",
      consentScan: null,
      signedByUserId: user.id,
      signedAt: now,
    };
    const signed = signClaim(claim, partIIIB, now);
    const consentScan = scan ? saveUpload(scan, ["pdf", "jpg", "png"]) : null;
    return {
      claim: { ...signed, partIIIB: { ...partIIIB, consentScan } },
      audit: [scan ? "CONSENT_UPLOADED_BY_CLERK" : "CONSENT_RECORDED_BY_CLERK"],
    };
  });
}

export function reportClaimProblem(
  user: User,
  id: number,
  version: number,
  parts: ReportablePart[],
  note: string,
): Claim {
  requirePatient(user);
  if (parts.length === 0) throw new WorkflowError("Mark at least one part that looks wrong.");
  if (!note.trim()) throw new WorkflowError("Write what is wrong, so the clerk can fix it.");
  return changeClaim(user, id, version, (claim, now) => ({
    claim: reportProblem(claim, { parts, note: note.trim(), reportedAt: now }, now),
    audit: ["PATIENT_REPORTED_PROBLEM"],
  }));
}

/** Logs the first time the patient opens the claim after each time it is sent. */
export function markViewed(user: User, id: number): void {
  requirePatient(user);
  const claim = getClaim(user, id);
  if (!claim?.sentAt) return;
  const sentAt = claim.sentAt;
  const alreadyLogged = readDb().auditLogs.some(
    (log) => log.action === "CLAIM_VIEWED_BY_PATIENT" && log.claimId === id && log.at >= sentAt,
  );
  if (alreadyLogged) return;
  updateDb((db) => withAudit(db, user, id, ["CLAIM_VIEWED_BY_PATIENT"], new Date().toISOString()));
}
