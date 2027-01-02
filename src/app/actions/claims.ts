"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireRole } from "@/lib/auth/session";
import { applyPartII17DraftToPartII } from "@/lib/cf2/part2-1-7-mapping";
import { normalizePartII17Draft, validatePartII17Draft } from "@/lib/cf2/part2-1-7";
import { applyDraftToPartII } from "@/lib/cf2/part2-8-10-mapping";
import { normalizeDraft, validateDraft } from "@/lib/cf2/part2-8-10";
import { approve, createClaim, deleteClaim, getClaim, savePartII, savePartIV, submit } from "@/lib/data/claims";
import { buildSamplePartII } from "@/lib/data/seed";
import { WorkflowError } from "@/lib/domain/workflow";

const claimRef = z.object({
  claimId: z.coerce.number().int().positive(),
  version: z.coerce.number().int().positive(),
});

const partIVSchema = z.object({
  representativeName: z.string().trim().min(1, "Enter the HCI representative's name.").transform((v) => v.toUpperCase()),
  designation: z.string().trim().min(1, "Enter the official capacity or designation.").transform((v) => v.toUpperCase()),
  dateSigned: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date signed."),
});

export async function startClaim(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("CLERK");
  let claimId = 0;
  const result = runAction(() => {
    claimId = createClaim(user, String(formData.get("memberId") ?? "")).id;
  });
  if (result.error) return result;
  redirect(`/main/claims/${claimId}/edit/1`);
}

export async function removeClaim(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("CLERK");
  const { claimId } = claimRef.pick({ claimId: true }).parse(Object.fromEntries(formData));
  return runAction(() => deleteClaim(user, claimId));
}

/** Stand-in until the Part II forms exist, so the rest of the flow can be tried. */
export async function fillSamplePartII(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("CLERK");
  const { claimId, version } = claimRef.parse(Object.fromEntries(formData));
  return runAction(() => savePartII(user, claimId, version, buildSamplePartII(new Date())));
}

/** Stage 2.1: saves items 1 to 7, leaving items 8 to 10 as they are. */
export async function savePartII17Action(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("CLERK");
  const { claimId, version } = claimRef.parse(Object.fromEntries(formData));
  let draft;
  try {
    draft = normalizePartII17Draft(JSON.parse(String(formData.get("draft") ?? "")));
  } catch {
    return { error: "The form data could not be read. Reload the page and try again." };
  }
  const firstError = validatePartII17Draft(draft).find((issue) => issue.severity === "error");
  if (firstError) return { error: firstError.message };
  return runAction(() => {
    const claim = getClaim(user, claimId);
    if (!claim) throw new WorkflowError("Claim not found.");
    savePartII(user, claimId, version, applyPartII17DraftToPartII(claim.partII, draft));
  });
}

/** Stage 2.2: saves items 8 to 10 from the encoder's draft, leaving items 1 to 7 as they are. */
export async function savePartII810Action(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("CLERK");
  const { claimId, version } = claimRef.parse(Object.fromEntries(formData));
  let draft;
  try {
    draft = normalizeDraft(JSON.parse(String(formData.get("draft") ?? "")));
  } catch {
    return { error: "The form data could not be read. Reload the page and try again." };
  }
  const firstError = validateDraft(draft).find((issue) => issue.severity === "error");
  if (firstError) return { error: firstError.message };
  return runAction(() => {
    const claim = getClaim(user, claimId);
    if (!claim) throw new WorkflowError("Claim not found.");
    savePartII(user, claimId, version, applyDraftToPartII(claim.partII, draft));
  });
}

export async function savePartIVAction(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("CLERK");
  const { claimId, version } = claimRef.parse(Object.fromEntries(formData));
  const parsed = partIVSchema.safeParse(Object.fromEntries(formData));
  return runAction(() => {
    if (!parsed.success) {
      throw new WorkflowError(parsed.error.issues[0]?.message ?? "Check the Part IV details.");
    }
    savePartIV(user, claimId, version, parsed.data);
  });
}

export async function approveSignedClaim(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("CLERK");
  const { claimId, version } = claimRef.parse(Object.fromEntries(formData));
  return runAction(() => approve(user, claimId, version));
}

export async function submitApprovedClaim(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("CLERK");
  const { claimId, version } = claimRef.parse(Object.fromEntries(formData));
  return runAction(() => submit(user, claimId, version));
}
