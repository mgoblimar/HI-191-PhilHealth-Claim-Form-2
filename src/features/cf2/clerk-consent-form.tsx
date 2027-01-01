"use client";

import { recordConsentAction } from "@/app/actions/part-iii";
import { ActionForm } from "@/components/action-form";
import { SignerFields } from "./signer-fields";

interface ClerkConsentFormProps {
  claimId: number;
  version: number;
  patientName: string;
  kind: "upload" | "representative";
}

export function ClerkConsentForm({ claimId, version, patientName, kind }: ClerkConsentFormProps) {
  const isUpload = kind === "upload";
  return (
    <ActionForm
      action={recordConsentAction}
      values={{ claimId, version }}
      label={isUpload ? "Upload signed consent" : "Record representative"}
      pendingLabel="Saving…"
      confirm="Record this consent? The claim will be marked as signed."
    >
      <div className="mb-5 space-y-4">
        {isUpload && (
          <label className="block font-semibold">
            Scan of the paper CF2 signed in Part III-B
            <input
              type="file"
              name="scan"
              required
              accept="application/pdf,image/png,image/jpeg"
              className="field mt-1 font-normal"
            />
            <span className="text-sm font-normal text-ink-soft">PDF, JPG or PNG, up to 5 MB</span>
          </label>
        )}
        <SignerFields
          signerTypes={isUpload ? ["PATIENT", "MEMBER", "REPRESENTATIVE"] : ["REPRESENTATIVE"]}
          patientName={patientName}
        />
      </div>
    </ActionForm>
  );
}
