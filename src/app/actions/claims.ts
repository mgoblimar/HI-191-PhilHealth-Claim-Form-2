"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireRole } from "@/lib/auth/session";
import { approve, createClaim, deleteClaim, savePartII, savePartIV, submit } from "@/lib/data/claims";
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
