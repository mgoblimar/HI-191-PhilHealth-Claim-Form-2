"use client";

import { useState, useTransition, type SyntheticEvent } from "react";
import { signItem10DoctorAction } from "@/app/actions/doctors";
import { normalizeUpper, sanitizeAmount, type CoPayMode } from "@/lib/cf2/part2-8-10";
import { SignaturePad } from "./signature-pad";

interface DoctorItem10FormProps {
  claimId: number;
  version: number;
  accreditationNo: string;
  initialPrintedName: string;
  initialCoPay: number | null;
  today: string;
}

/** Renders a typed name into a crisp PNG data URL so Item 10 stores a uniform signature image. */
function renderTypedSignatureDataUrl(text: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 180;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#14291a";
  ctx.font = "italic 600 40px Georgia, 'Times New Roman', serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text.trim(), canvas.width / 2, canvas.height / 2, canvas.width - 40);
  return canvas.toDataURL("image/png");
}

const comparable = (name: string) => name.trim().replace(/\s+/g, " ").toUpperCase();

export function DoctorItem10Form({
  claimId,
  version,
  accreditationNo,
  initialPrintedName,
  initialCoPay,
  today,
}: DoctorItem10FormProps) {
  const [printedName, setPrintedName] = useState(initialPrintedName);
  const [coPayMode, setCoPayMode] = useState<CoPayMode>(
    initialCoPay !== null && initialCoPay > 0 ? "WITH_COPAY" : "NO_COPAY",
  );
  const [coPayAmount, setCoPayAmount] = useState(
    initialCoPay !== null && initialCoPay > 0 ? String(initialCoPay) : "",
  );
  const [signMode, setSignMode] = useState<"DRAW" | "TYPE">("DRAW");
  const [drawnImage, setDrawnImage] = useState<string | null>(null);
  const [typedSignature, setTypedSignature] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    setError(null);

    const cleanedName = printedName.trim().toUpperCase();
    if (!cleanedName) {
      setError("Enter your printed name.");
      return;
    }

    if (coPayMode === "WITH_COPAY") {
      const num = Number(coPayAmount);
      if (!coPayAmount.trim() || !Number.isFinite(num) || num <= 0) {
        setError("Enter a co-pay amount greater than ₱0.00, or choose No co-pay.");
        return;
      }
    }

    let signatureDataUrl = "";
    if (signMode === "DRAW") {
      if (!drawnImage) {
        setError("Draw your signature in the box, or switch to Type signature.");
        return;
      }
      signatureDataUrl = drawnImage;
    } else {
      if (!typedSignature.trim()) {
        setError(`Type your printed name (${cleanedName}) to sign.`);
        return;
      }
      if (comparable(typedSignature) !== comparable(cleanedName)) {
        setError(`Type your name matching your Printed Name: ${cleanedName}.`);
        return;
      }
      signatureDataUrl = renderTypedSignatureDataUrl(typedSignature);
    }

    const formData = new FormData();
    formData.set("claimId", String(claimId));
    formData.set("version", String(version));
    formData.set("printedName", cleanedName);
    formData.set("coPayMode", coPayMode);
    formData.set("coPayAmount", coPayMode === "WITH_COPAY" ? coPayAmount : "");
    formData.set("signatureDataUrl", signatureDataUrl);

    startTransition(async () => {
      const result = await signItem10DoctorAction(formData);
      if (result.error) setError(result.error);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="panel space-y-5 border-t-4 border-t-green">
      <div>
        <h2 className="text-xl font-bold">
          Part II Item 10: Your Professional Details, Co-Pay &amp; Signature
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          You may update your printed name and co-pay declaration below before signing.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-4">
          <div>
            <span className="block text-xs font-medium text-ink-soft">Accreditation No.</span>
            <p className="mt-1 rounded border border-rule bg-ground px-3 py-2 font-mono font-semibold tabular-nums">
              {accreditationNo}
            </p>
          </div>

          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Printed Name</span>
            <input
              type="text"
              required
              maxLength={120}
              value={printedName}
              onChange={(e) => setPrintedName(normalizeUpper(e.target.value))}
              placeholder="LAST NAME, FIRST NAME M.I., MD"
              className="field uppercase"
            />
          </label>
        </div>

        <fieldset className="space-y-3 rounded border border-rule bg-ground p-4">
          <legend className="px-1 text-sm font-semibold">Fees / Co-Pay Details</legend>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="radio"
              name="doctorCoPayMode"
              checked={coPayMode === "NO_COPAY"}
              onChange={() => {
                setCoPayMode("NO_COPAY");
                setCoPayAmount("");
              }}
              className="size-4 accent-green-deep"
            />
            No co-pay on top of PhilHealth Benefit
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="radio"
              name="doctorCoPayMode"
              checked={coPayMode === "WITH_COPAY"}
              onChange={() => setCoPayMode("WITH_COPAY")}
              className="size-4 accent-green-deep"
            />
            With co-pay on top of PhilHealth Benefit
          </label>
          <div className="max-w-52 pl-6">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-ink-soft">Co-pay amount (PHP)</span>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-ink-soft">
                  ₱
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  disabled={coPayMode !== "WITH_COPAY"}
                  value={coPayMode === "WITH_COPAY" ? coPayAmount : ""}
                  onChange={(e) => setCoPayAmount(sanitizeAmount(e.target.value))}
                  placeholder="0.00"
                  className="field pl-7 tabular-nums disabled:cursor-not-allowed disabled:bg-ground disabled:text-ink-soft"
                />
              </div>
            </label>
          </div>
        </fieldset>
      </div>

      <div className="space-y-3 border-t border-rule pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">Signature Over Printed Name</span>
          <div className="inline-flex rounded border border-ink/30 bg-ground p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSignMode("DRAW")}
              className={`rounded px-2.5 py-1 ${
                signMode === "DRAW" ? "bg-paper text-ink shadow-xs" : "text-ink-soft hover:text-ink"
              }`}
            >
              Draw signature
            </button>
            <button
              type="button"
              onClick={() => setSignMode("TYPE")}
              className={`rounded px-2.5 py-1 ${
                signMode === "TYPE" ? "bg-paper text-ink shadow-xs" : "text-ink-soft hover:text-ink"
              }`}
            >
              Type signature
            </button>
          </div>
        </div>

        {signMode === "DRAW" ? (
          <div>
            <p className="mb-2 text-sm text-ink-soft">
              Draw your signature below using your mouse, trackpad, pen, or finger.
            </p>
            <SignaturePad onChange={setDrawnImage} />
          </div>
        ) : (
          <div className="max-w-lg">
            <label htmlFor="doctorTypedSig" className="text-sm text-ink-soft">
              Type <strong>{printedName.trim() || "your printed name"}</strong> to sign electronically:
            </label>
            <input
              id="doctorTypedSig"
              type="text"
              autoComplete="off"
              maxLength={120}
              value={typedSignature}
              onChange={(e) => setTypedSignature(e.target.value)}
              className="field mt-1 text-xl italic"
            />
          </div>
        )}

        <p className="text-sm">
          Date signed: <strong>{today}</strong>
        </p>
      </div>

      {error && (
        <p role="alert" className="font-medium text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={isPending} className="btn btn-primary">
          {isPending ? "Signing…" : "Approve & sign Item 10"}
        </button>
      </div>
    </form>
  );
}
