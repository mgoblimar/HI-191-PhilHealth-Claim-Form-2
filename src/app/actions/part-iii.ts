"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireRole } from "@/lib/auth/session";
import {
  markViewed,
  recordConsent,
  reportClaimProblem,
  savePartIIIA,
  signAsPatient,
  updateSettings,
  type PortalSignature,
} from "@/lib/data/part-iii";
import { consentSchema, partIIIASchema } from "@/lib/domain/part-iii-schema";
import { REPORTABLE_PARTS } from "@/lib/domain/status";
import type { PartIIIA, ReportablePart } from "@/lib/domain/types";

const INVALID_FORM: ActionResult = { error: "Some answers could not be read. Check the form and try again." };
const MAX_NOTE = 1000;
const PNG_PREFIX = "data:image/png;base64,";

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

function readSignature(formData: FormData): PortalSignature | null {
  const typedName = formData.get("typedName");
  if (typeof typedName === "string") return { style: "TYPED", typedName };
  const image = formData.get("signatureImage");
  if (typeof image !== "string" || !image.startsWith(PNG_PREFIX)) return null;
  return { style: "PAD", image: Buffer.from(image.slice(PNG_PREFIX.length), "base64") };
}

export async function signPartIIIB(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("PATIENT");
  const ref = claimRef.safeParse(fields(formData));
  const consent = consentSchema.safeParse(fields(formData));
  if (!ref.success || !consent.success) return INVALID_FORM;
  if (formData.get("agree") !== "on") return { error: "Tick the box to say you agree." };
  const { claimId, version } = ref.data;
  const result = runAction(() => {
    signAsPatient(user, claimId, version, consent.data, readSignature(formData));
  });
  if (result.error) return result;
  redirect(`/patient/claims/${claimId}`);
}

export async function reportProblemAction(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("PATIENT");
  const ref = claimRef.safeParse(fields(formData));
  const report = z
    .object({
      parts: z.array(z.enum(Object.keys(REPORTABLE_PARTS) as [ReportablePart, ...ReportablePart[]])),
      note: z.string().max(MAX_NOTE),
    })
    .safeParse({ parts: formData.getAll("parts"), note: formData.get("note") });
  if (!ref.success || !report.success) return INVALID_FORM;
  return runAction(() => {
    reportClaimProblem(user, ref.data.claimId, ref.data.version, report.data.parts, report.data.note);
  });
}

export async function recordConsentAction(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("CLERK");
  const ref = claimRef.safeParse(fields(formData));
  const consent = consentSchema.safeParse(fields(formData));
  if (!ref.success || !consent.success) return INVALID_FORM;
  const file = formData.get("scan");
  // The upload form always sends this field; the representative form never does.
  const isUpload = file instanceof File;
  if (isUpload && file.size === 0) return { error: "Choose the scan of the signed form." };
  const scan = isUpload ? Buffer.from(await file.arrayBuffer()) : null;
  return runAction(() => {
    recordConsent(user, ref.data.claimId, ref.data.version, consent.data, scan);
  });
}

export async function logClaimView(claimId: number): Promise<void> {
  const user = await requireRole("PATIENT");
  markViewed(user, z.number().int().parse(claimId));
}

const percent = z.coerce.number().min(0).max(100);

export async function savePartIIISettings(formData: FormData): Promise<ActionResult> {
  const user = await requireRole("ADMIN");
  const settings = z
    .object({
      signatureStyle: z.enum(["TYPED", "PAD"]),
      SENIOR: percent,
      PWD: percent,
      PERSONAL: percent,
    })
    .safeParse(fields(formData));
  if (!settings.success) return { error: "Each discount rate must be from 0 to 100." };
  const { signatureStyle, ...discountRates } = settings.data;
  return runAction(() => updateSettings(user, { signatureStyle, discountRates }));
}
