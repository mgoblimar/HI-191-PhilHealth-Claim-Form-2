"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireRole } from "@/lib/auth/session";
import { savePartIIIA, updateSettings } from "@/lib/data/part-iii";
import { partIIIASchema } from "@/lib/domain/part-iii-schema";
import type { PartIIIA } from "@/lib/domain/types";

const INVALID_FORM: ActionResult = { error: "Some answers could not be read. Check the form and try again." };

const claimRef = z.object({
  claimId: z.coerce.number().int().positive(),
  version: z.coerce.number().int().positive(),
});

const fields = (formData: FormData) => Object.fromEntries(formData);

export async function saveCharges(
  claimId: number,
  version: number,
  input: PartIIIA,
  send: boolean,
): Promise<ActionResult> {
  const user = await requireRole("CLERK");
  const ref = claimRef.safeParse({ claimId, version });
  const charges = partIIIASchema.safeParse(input);
  if (!ref.success || !charges.success) return INVALID_FORM;
  const result = runAction(() => {
    savePartIIIA(user, ref.data.claimId, ref.data.version, charges.data, { send: send === true });
  });
  if (result.error || !send) return result;
  redirect(`/main/claims/${ref.data.claimId}/edit/3-2`);
}

const percent = z.coerce.number().min(0).max(100);

export async function savePartIIISettings(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("ADMIN");
  const settings = z
    .object({
      SENIOR: percent,
      PWD: percent,
      PERSONAL: percent,
    })
    .safeParse(fields(formData));
  if (!settings.success) return { error: "Each discount rate must be from 0 to 100." };
  return runAction(() => updateSettings(user, { discountRates: settings.data }));
}
