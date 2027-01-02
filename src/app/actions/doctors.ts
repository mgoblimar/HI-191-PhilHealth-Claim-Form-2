"use server";

import { z } from "zod";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireRole } from "@/lib/auth/session";
import { applyDraftToPartII } from "@/lib/cf2/part2-8-10-mapping";
import { normalizeDraft, validateDraft } from "@/lib/cf2/part2-8-10";
import { getClaim } from "@/lib/data/claims";
import {
  cancelDoctorApprovalRequest,
  requestItem10ChangesAsDoctor,
  sendDoctorForApproval,
  signItem10AsDoctor,
} from "@/lib/data/doctors";
import { WorkflowError } from "@/lib/domain/workflow";

const claimRef = z.object({
  claimId: z.coerce.number().int().positive(),
  version: z.coerce.number().int().positive(),
});

/** Clerk action: saves the Stage 2.2 draft and sends one specific professional card for approval. */
export async function sendProfessionalForApprovalAction(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("CLERK");
  const parsed = claimRef.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid claim reference. Reload the page and try again." };
  const targetId = String(formData.get("professionalId") ?? "").trim();
  if (!targetId) return { error: "Choose a professional card to send." };

  let draft;
  try {
    draft = normalizeDraft(JSON.parse(String(formData.get("draft") ?? "")));
  } catch {
    return { error: "The form data could not be read. Reload the page and try again." };
  }

  const targetEntry = draft.item10.find((e) => e.id === targetId || e.accreditationNo === targetId);
  if (!targetEntry) {
    return { error: "Professional card was not found in the form." };
  }
  if (!targetEntry.coPayMode) {
    return { error: "Select a co-pay option (No co-pay or With co-pay) for this doctor before sending." };
  }

  const firstError = validateDraft(draft).find((issue) => issue.severity === "error");
  if (firstError) return { error: firstError.message };

  return runAction(() => {
    const claim = getClaim(user, parsed.data.claimId);
    if (!claim) throw new WorkflowError("Claim not found.");
    sendDoctorForApproval(
      user,
      parsed.data.claimId,
      parsed.data.version,
      applyDraftToPartII(claim.partII, draft),
      targetEntry.id,
    );
  });
}

/** Clerk action: cancels a pending doctor approval request on one card so it can be edited or removed. */
export async function cancelProfessionalApprovalAction(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("CLERK");
  const parsed = claimRef.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid claim reference. Reload the page and try again." };
  const targetId = String(formData.get("professionalId") ?? "").trim();
  if (!targetId) return { error: "Choose a professional card to cancel." };

  return runAction(() => {
    cancelDoctorApprovalRequest(user, parsed.data.claimId, parsed.data.version, targetId);
  });
}

const doctorSignSchema = z.object({
  claimId: z.coerce.number().int().positive(),
  version: z.coerce.number().int().positive(),
  printedName: z.string().trim().min(1, "Enter your printed name."),
  coPayMode: z.enum(["NO_COPAY", "WITH_COPAY"]),
  coPayAmount: z.string().optional().default(""),
  signatureDataUrl: z.string().min(1, "Add your signature before signing."),
});

/** Doctor action: edits own printed name & co-pay details and signs Item 10. */
export async function signItem10DoctorAction(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("DOCTOR");
  const parsed = doctorSignSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form details and try again." };
  }
  const { claimId, version, printedName, coPayMode, coPayAmount, signatureDataUrl } = parsed.data;

  let coPay: number | null = null;
  if (coPayMode === "WITH_COPAY") {
    const num = Number(coPayAmount);
    if (!coPayAmount.trim() || !Number.isFinite(num) || num <= 0) {
      return { error: "Enter a co-pay amount greater than ₱0.00." };
    }
    coPay = num;
  }

  return runAction(() => {
    signItem10AsDoctor(user, claimId, version, { printedName, coPay, signatureDataUrl });
  });
}

const doctorRejectSchema = z.object({
  claimId: z.coerce.number().int().positive(),
  version: z.coerce.number().int().positive(),
  note: z.string().trim().min(1, "Write what needs to be corrected.").max(1000),
});

/** Doctor action: returns their Item 10 entry to the clerk with a correction note. */
export async function requestItem10ChangesDoctorAction(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("DOCTOR");
  const parsed = doctorRejectSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Write what needs to be corrected." };
  }
  return runAction(() => {
    requestItem10ChangesAsDoctor(user, parsed.data.claimId, parsed.data.version, parsed.data.note);
  });
}
