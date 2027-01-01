"use client";

import { useLayoutEffect, useRef, useState, useTransition } from "react";
import type { SyntheticEvent } from "react";
import { signPartIIIB } from "@/app/actions/part-iii";
import { CONSENT_TEXT } from "@/lib/domain/consent";
import { peso } from "@/lib/domain/format";
import type { SignatureStyle } from "@/lib/domain/types";
import { SignaturePad } from "./signature-pad";
import { SignerFields } from "./signer-fields";

interface SignFormProps {
  claimId: number;
  version: number;
  patientName: string;
  totalCoPay: number;
  today: string;
  signatureStyle: SignatureStyle;
}

export function SignForm({ claimId, version, patientName, totalCoPay, today, signatureStyle }: SignFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [signer, setSigner] = useState({ name: patientName, thumbmarkUsed: false });
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  // Next.js keeps this page mounted when the patient leaves it.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog?.close();
  }, []);

  function review(event: SyntheticEvent) {
    event.preventDefault();
    if (signatureStyle === "PAD" && !signer.thumbmarkUsed && !image) {
      setError("Draw your signature in the box.");
      return;
    }
    setError(undefined);
    dialogRef.current?.showModal();
  }

  function sign() {
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    if (signatureStyle === "PAD" && image) formData.set("signatureImage", image);
    startTransition(async () => {
      const result = await signPartIIIB(formData);
      if (result?.error) setError(result.error);
      dialogRef.current?.close();
    });
  }

  return (
    <form ref={formRef} onSubmit={review} className="space-y-5">
      <input type="hidden" name="claimId" value={claimId} />
      <input type="hidden" name="version" value={version} />

      <section className="panel" aria-labelledby="consent-title">
        <h2 id="consent-title" className="text-lg font-bold">
          B. Consent to access patient record/s
        </h2>
        <div className="mt-3 space-y-3 border-l-4 border-green pl-4 leading-relaxed">
          {CONSENT_TEXT.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <label className="mt-5 flex items-start gap-2 font-semibold">
          <input type="checkbox" name="agree" required className="mt-1 size-4 shrink-0 accent-link" />I have read and
          agree
        </label>
      </section>

      <section className="panel space-y-5">
        <SignerFields
          signerTypes={["PATIENT", "MEMBER", "REPRESENTATIVE"]}
          patientName={patientName}
          lockPatientName
          onChange={setSigner}
        />
        {signer.thumbmarkUsed ? (
          <p>The thumbmark goes on the printed form. No signature is needed here.</p>
        ) : signatureStyle === "TYPED" ? (
          <div>
            <label htmlFor="typedName" className="font-semibold">
              Signature
            </label>
            <p id="typedName-hint" className="text-sm text-ink-soft">
              Type {signer.name || "the printed name"} to sign.
            </p>
            <input
              id="typedName"
              name="typedName"
              required
              autoComplete="off"
              maxLength={120}
              aria-describedby="typedName-hint"
              className="field mt-1 text-xl italic"
            />
          </div>
        ) : (
          <div>
            <p className="font-semibold">Signature</p>
            <p className="mb-2 text-sm text-ink-soft">Draw it with your finger, a pen or the mouse.</p>
            <SignaturePad onChange={setImage} />
          </div>
        )}
        <p>
          Date signed: <strong>{today}</strong>
        </p>
      </section>

      {error && (
        <p role="alert" className="font-medium text-danger">
          {error}
        </p>
      )}
      <button className="btn btn-primary">Review and sign</button>

      <dialog
        ref={dialogRef}
        aria-labelledby="confirm-title"
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-md border-t-8 border-yellow bg-paper p-6 text-ink backdrop:bg-ink/50"
      >
        <h2 id="confirm-title" className="text-xl font-bold">
          Sign this claim?
        </h2>
        <p className="mt-3">Amount you will pay:</p>
        <p className="font-display text-3xl font-extrabold">{peso(totalCoPay)}</p>
        <p className="mt-3">
          Signing as <strong>{signer.name}</strong>. You cannot change your consent here after signing.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" className="btn btn-secondary" disabled={isPending} onClick={() => dialogRef.current?.close()}>
            Go back
          </button>
          <button type="button" className="btn btn-primary" disabled={isPending} onClick={sign}>
            {isPending ? "Signing…" : "Sign"}
          </button>
        </div>
      </dialog>
    </form>
  );
}
