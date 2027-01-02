import "server-only";
import { isDeepStrictEqual } from "node:util";
import { hasBeenSentToDoctor } from "@/lib/domain/doctors";
import type { AuditAction, Claim, PartII, PartIV, User } from "@/lib/domain/types";
import { withBenefit } from "@/lib/domain/part-iii-a";
import { approveClaim, editClaim, submitClaim, WorkflowError } from "@/lib/domain/workflow";
import { MEMBERS } from "./accounts";
import { EMPTY_PART_II } from "./seed";
import { readDb, updateDb, withAudit } from "./store";

// Every read and write of a claim goes through this file, which checks that the
// user may touch it. Pages and actions never read the store directly.

function canSee(user: User, claim: Claim): boolean {
  if (user.role === "ADMIN") return true;
  if (user.role === "CLERK") return claim.facilityId === user.facilityId;
  if (user.role === "DOCTOR") {
    return (
      Boolean(user.accreditationNo) &&
      claim.partII.professionals.some(
        (pro) => pro.accreditationNo === user.accreditationNo && hasBeenSentToDoctor(pro),
      )
    );
  }
  return claim.memberId === user.memberId && claim.sentAt !== null;
}

export function listClaims(user: User): Claim[] {
  return readDb().claims.filter((claim) => canSee(user, claim));
}

export function getClaim(user: User, id: number): Claim | null {
  return listClaims(user).find((claim) => claim.id === id) ?? null;
}

interface ClaimChange {
  claim: Claim;
  audit: AuditAction[];
}

/** Pass the version the user was looking at, so a stale page cannot overwrite newer data. */
export function changeClaim(
  user: User,
  id: number,
  version: number,
  change: (claim: Claim, now: string) => ClaimChange,
): Claim {
  const current = getClaim(user, id);
  if (!current) throw new WorkflowError("This claim was not found.");
  if (current.version !== version) {
    throw new WorkflowError("This claim was changed since you opened it. Reload the page and try again.");
  }
  const now = new Date().toISOString();
  const { claim, audit } = change(current, now);
  if (claim === current && audit.length === 0) return current;
  updateDb((db) =>
    withAudit(
      { ...db, claims: db.claims.map((c) => (c.id === id ? claim : c)) },
      user,
      id,
      audit,
      now,
    ),
  );
  return claim;
}

export function requireClerk(user: User): string {
  if (user.role !== "CLERK" || !user.facilityId) {
    throw new WorkflowError("Only a facility clerk can do this.");
  }
  return user.facilityId;
}

export function createClaim(user: User, memberId: string): Claim {
  const facilityId = requireClerk(user);
  if (!MEMBERS.some((member) => member.id === memberId)) {
    throw new WorkflowError("Choose a patient from the list.");
  }
  const now = new Date().toISOString();
  const id = readDb().nextClaimId;
  const claim: Claim = {
    id,
    seriesNo: `CF2-${String(id).padStart(6, "0")}`,
    facilityId,
    memberId,
    status: "DRAFT",
    version: 1,
    partII: EMPTY_PART_II,
    partIIIA: null,
    partIIIB: null,
    partIV: null,
    correction: null,
    patientNotice: null,
    createdByUserId: user.id,
    createdAt: now,
    updatedAt: now,
    sentAt: null,
    approvedAt: null,
    submittedAt: null,
  };
  updateDb((db) =>
    withAudit(
      { ...db, claims: [...db.claims, claim], nextClaimId: id + 1 },
      user,
      id,
      ["CLAIM_CREATED"],
      now,
    ),
  );
  return claim;
}

export function deleteClaim(user: User, id: number): void {
  requireClerk(user);
  const claim = getClaim(user, id);
  if (!claim) throw new WorkflowError("This claim was not found.");
  if (claim.status !== "DRAFT") throw new WorkflowError("Only draft claims can be deleted.");
  updateDb((db) =>
    withAudit(
      { ...db, claims: db.claims.filter((c) => c.id !== id) },
      user,
      id,
      ["CLAIM_DELETED"],
      new Date().toISOString(),
    ),
  );
}

export function editAudit(
  before: Claim,
  after: Claim,
  signatureCleared: boolean,
  doctorSignatureCleared = false,
): AuditAction[] {
  if (before === after) return [];
  const actions: AuditAction[] = ["CLAIM_EDITED"];
  if (signatureCleared) actions.push("SIGNATURE_CLEARED_BY_EDIT");
  if (doctorSignatureCleared) actions.push("DOCTOR_SIGNATURE_CLEARED");
  return actions;
}

/** For stages 2.1 and 2.2. Clears the patient's signature when something changed. */
export function savePartII(user: User, id: number, version: number, partII: PartII): Claim {
  requireClerk(user);
  const { caseRates } = readDb().settings;
  return changeClaim(user, id, version, (claim, now) => {
    const sameRates =
      partII.firstCaseRate === claim.partII.firstCaseRate &&
      partII.secondCaseRate === claim.partII.secondCaseRate;
    // The Part III-A benefit comes from the case rates, so it has to follow them.
    const edit =
      claim.partIIIA && !sameRates
        ? { partII, partIIIA: withBenefit(claim.partIIIA, partII, caseRates) }
        : { partII };
    const result = editClaim(claim, edit, now);
    return {
      claim: result.claim,
      audit: editAudit(claim, result.claim, result.signatureCleared, result.doctorSignatureCleared),
    };
  });
}

/** For stage 4. Does not clear the patient's signature. */
export function savePartIV(user: User, id: number, version: number, partIV: PartIV): Claim {
  requireClerk(user);
  return changeClaim(user, id, version, (claim, now) => {
    if (claim.status === "SUBMITTED") {
      throw new WorkflowError("Submitted claims can no longer be edited.");
    }
    if (isDeepStrictEqual(claim.partIV, partIV)) {
      return { claim, audit: [] };
    }
    return {
      claim: { ...claim, partIV, version: claim.version + 1, updatedAt: now },
      audit: ["CLAIM_EDITED"],
    };
  });
}

export function approve(user: User, id: number, version: number): Claim {
  requireClerk(user);
  return changeClaim(user, id, version, (claim, now) => ({
    claim: approveClaim(claim, now),
    audit: ["CLAIM_APPROVED"],
  }));
}

export function submit(user: User, id: number, version: number): Claim {
  requireClerk(user);
  return changeClaim(user, id, version, (claim, now) => ({
    claim: submitClaim(claim, now),
    audit: ["CLAIM_SUBMITTED"],
  }));
}
