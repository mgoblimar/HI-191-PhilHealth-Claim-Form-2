import "server-only";
import {
  findDirectoryProfessional,
  findDoctorUser,
  formatDoctorPrintedName,
  getProfessionalSignStatus,
  manilaDateMmDdYyyy,
} from "@/lib/domain/doctors";
import { withBenefit } from "@/lib/domain/part-iii-a";
import type { Claim, ClaimProfessional, PartII, User } from "@/lib/domain/types";
import { editClaim, WorkflowError } from "@/lib/domain/workflow";
import { changeClaim, editAudit, requireClerk } from "./claims";
import { readDb } from "./store";

const ACC_RE = /^\d{4}-\d{9}-\d$/;
const PNG_DATA_URL_PREFIX = "data:image/png;base64,";

function requireDoctor(user: User): string {
  if (user.role !== "DOCTOR" || !user.accreditationNo) {
    throw new WorkflowError("Only an accredited doctor can do this.");
  }
  return user.accreditationNo;
}

/**
 * Saves the current Part II draft (preserving other doctors' statuses) and sends a
 * single listed professional's Item 10 card to their linked Doctor Portal account.
 */
export function sendDoctorForApproval(
  user: User,
  claimId: number,
  version: number,
  partII: PartII,
  targetProfessionalIdOrAccNo: string,
): Claim {
  requireClerk(user);
  const { caseRates } = readDb().settings;

  return changeClaim(user, claimId, version, (claim, now) => {
    const sameRates =
      partII.firstCaseRate === claim.partII.firstCaseRate &&
      partII.secondCaseRate === claim.partII.secondCaseRate;
    const edit =
      claim.partIIIA && !sameRates
        ? { partII, partIIIA: withBenefit(claim.partIIIA, partII, caseRates) }
        : { partII };
    const edited = editClaim(claim, edit, now);
    const baseClaim = edited.claim;

    const targetIndex = baseClaim.partII.professionals.findIndex(
      (p) => p.id === targetProfessionalIdOrAccNo || p.accreditationNo === targetProfessionalIdOrAccNo,
    );
    if (targetIndex === -1) {
      throw new WorkflowError("Enter the doctor's Accreditation No. before sending for approval.");
    }
    const target = baseClaim.partII.professionals[targetIndex];
    if (!ACC_RE.test(target.accreditationNo)) {
      throw new WorkflowError("Enter a valid Accreditation No. (####-#########-#) before sending.");
    }

    const duplicates = baseClaim.partII.professionals.filter(
      (p) => p.accreditationNo === target.accreditationNo,
    );
    if (duplicates.length > 1) {
      throw new WorkflowError("Each accredited doctor can only be listed once on the same claim.");
    }

    const dirPro = findDirectoryProfessional(target.accreditationNo);
    if (!dirPro) {
      throw new WorkflowError(
        "This accreditation number is not in the accredited professionals directory. Verify the number or use Sign in person.",
      );
    }
    if (dirPro.status !== "ACCREDITED") {
      throw new WorkflowError(
        `${dirPro.name}'s accreditation status is ${dirPro.status.toLowerCase()}, so this claim cannot be sent to their portal account.`,
      );
    }
    const doctorUser = findDoctorUser(target.accreditationNo);
    if (!doctorUser) {
      throw new WorkflowError("No active Doctor Portal account is linked to this accreditation number.");
    }

    const updatedTarget: ClaimProfessional = {
      ...target,
      name: target.name.trim() || formatDoctorPrintedName(dirPro.name),
      signatureDataUrl: undefined,
      dateSigned: undefined,
      signatureStatus: "PENDING_SIGNATURE",
      signatureMethod: null,
      sentForSignatureAt: now,
      signedByUserId: null,
      signedAt: null,
      rejectionNote: null,
    };

    const professionals = baseClaim.partII.professionals.map((p, idx) =>
      idx === targetIndex ? updatedTarget : p,
    );

    const priorAudit = editAudit(
      claim,
      baseClaim,
      edited.signatureCleared,
      edited.doctorSignatureCleared,
    );

    return {
      claim: {
        ...baseClaim,
        partII: { ...baseClaim.partII, professionals },
        version: claim.version + 1,
        updatedAt: now,
      },
      audit: [...priorAudit, "CLAIM_SENT_TO_DOCTOR"],
    };
  });
}

/** Lets a clerk cancel a pending approval request for a single doctor so the card can be edited or removed. */
export function cancelDoctorApprovalRequest(
  user: User,
  claimId: number,
  version: number,
  targetProfessionalIdOrAccNo: string,
): Claim {
  requireClerk(user);
  return changeClaim(user, claimId, version, (claim, now) => {
    if (claim.status === "SUBMITTED") {
      throw new WorkflowError("Submitted claims can no longer be edited.");
    }
    const idx = claim.partII.professionals.findIndex(
      (p) => p.id === targetProfessionalIdOrAccNo || p.accreditationNo === targetProfessionalIdOrAccNo,
    );
    if (idx === -1) throw new WorkflowError("Professional entry was not found on this claim.");
    const target = claim.partII.professionals[idx];
    if (getProfessionalSignStatus(target) !== "PENDING_SIGNATURE") {
      throw new WorkflowError("This entry is no longer waiting for the doctor's signature.");
    }
    const professionals = claim.partII.professionals.map((p, i) =>
      i === idx
        ? {
            id: p.id,
            accreditationNo: p.accreditationNo,
            name: p.name,
            coPay: p.coPay,
            signatureStatus: "NOT_SENT" as const,
          }
        : p,
    );
    return {
      claim: {
        ...claim,
        partII: { ...claim.partII, professionals },
        version: claim.version + 1,
        updatedAt: now,
      },
      audit: ["CLAIM_EDITED"],
    };
  });
}

export interface DoctorSignInput {
  printedName: string;
  coPay: number | null;
  signatureDataUrl: string;
}

/** Allows the matched accredited doctor to update their own printed name & co-pay and sign Item 10. */
export function signItem10AsDoctor(
  user: User,
  claimId: number,
  version: number,
  input: DoctorSignInput,
): Claim {
  const accreditationNo = requireDoctor(user);
  const printedName = input.printedName.trim().toUpperCase();
  if (!printedName) {
    throw new WorkflowError("Enter your printed name as it should appear on Item 10.");
  }
  if (input.coPay !== null && (!Number.isFinite(input.coPay) || input.coPay <= 0)) {
    throw new WorkflowError("Enter a co-pay amount greater than ₱0.00, or choose No co-pay.");
  }
  if (!input.signatureDataUrl.startsWith(PNG_DATA_URL_PREFIX)) {
    throw new WorkflowError("Add your signature before approving.");
  }

  return changeClaim(user, claimId, version, (claim, now) => {
    if (claim.status === "SUBMITTED") {
      throw new WorkflowError("Submitted claims can no longer be signed.");
    }
    const idx = claim.partII.professionals.findIndex((p) => p.accreditationNo === accreditationNo);
    if (idx === -1) {
      throw new WorkflowError("You are no longer listed on this claim.");
    }
    const target = claim.partII.professionals[idx];
    if (getProfessionalSignStatus(target) !== "PENDING_SIGNATURE") {
      throw new WorkflowError("This claim is not currently waiting for your signature.");
    }

    const updated: ClaimProfessional = {
      ...target,
      name: printedName,
      coPay: input.coPay !== null ? Math.round(input.coPay * 100) / 100 : null,
      signatureDataUrl: input.signatureDataUrl,
      dateSigned: manilaDateMmDdYyyy(now),
      signatureStatus: "SIGNED",
      signatureMethod: "PORTAL",
      signedByUserId: user.id,
      signedAt: now,
      rejectionNote: null,
    };

    const professionals = claim.partII.professionals.map((p, i) => (i === idx ? updated : p));
    return {
      claim: {
        ...claim,
        partII: { ...claim.partII, professionals },
        version: claim.version + 1,
        updatedAt: now,
      },
      audit: ["DOCTOR_SIGNED_ITEM_10"],
    };
  });
}

/** Allows the matched accredited doctor to return their Item 10 entry for correction with a note. */
export function requestItem10ChangesAsDoctor(
  user: User,
  claimId: number,
  version: number,
  note: string,
): Claim {
  const accreditationNo = requireDoctor(user);
  const trimmed = note.trim();
  if (!trimmed) {
    throw new WorkflowError("Explain what needs to be corrected so the clerk can update the claim.");
  }

  return changeClaim(user, claimId, version, (claim, now) => {
    if (claim.status === "SUBMITTED") {
      throw new WorkflowError("Submitted claims can no longer be changed.");
    }
    const idx = claim.partII.professionals.findIndex((p) => p.accreditationNo === accreditationNo);
    if (idx === -1) {
      throw new WorkflowError("You are no longer listed on this claim.");
    }
    const target = claim.partII.professionals[idx];
    if (getProfessionalSignStatus(target) !== "PENDING_SIGNATURE") {
      throw new WorkflowError("This claim is not currently waiting for your signature.");
    }

    const updated: ClaimProfessional = {
      ...target,
      signatureDataUrl: undefined,
      dateSigned: undefined,
      signatureStatus: "REJECTED",
      signatureMethod: null,
      signedByUserId: null,
      signedAt: null,
      rejectionNote: trimmed,
    };

    const professionals = claim.partII.professionals.map((p, i) => (i === idx ? updated : p));
    return {
      claim: {
        ...claim,
        partII: { ...claim.partII, professionals },
        version: claim.version + 1,
        updatedAt: now,
      },
      audit: ["DOCTOR_REQUESTED_CHANGES"],
    };
  });
}
