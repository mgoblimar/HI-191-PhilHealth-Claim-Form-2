"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireRole } from "@/lib/auth/session";
import { approve, createClaim, deleteClaim, savePartII, submit } from "@/lib/data/claims";
import { buildSamplePartII } from "@/lib/data/seed";

const claimRef = z.object({
  claimId: z.coerce.number().int().positive(),
  version: z.coerce.number().int().positive(),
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
