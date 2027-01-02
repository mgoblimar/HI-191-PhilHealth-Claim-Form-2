"use client";

import { useState, useTransition } from "react";
import { savePartII810Action } from "@/app/actions/claims";
import {
  cancelProfessionalApprovalAction,
  sendProfessionalForApprovalAction,
} from "@/app/actions/doctors";
import { PartII_8_to_10_Encoder } from "@/components/cf2/PartII_8_to_10_Encoder";
import { draftFromPartII } from "@/lib/cf2/part2-8-10-mapping";
import { computeTotalCoPay, validateDraft, type CF2PartII_8_to_10_Draft } from "@/lib/cf2/part2-8-10";
import type { Claim } from "@/lib/domain/types";

/** Stage 2.2: Part II items 8 to 10. Part III-A reads the case rates and item 10 co-pays saved here. */
export function Stage22PartII({ claim }: { claim: Claim }) {
  const [notice, setNotice] = useState<string | null>(null);
  // Remount when the saved version changes, so the draft restarts from what was saved.
  return (
    <Editor
      key={`${claim.id}-${claim.version}`}
      claim={claim}
      notice={notice}
      onNotice={setNotice}
    />
  );
}

function Editor({
  claim,
  notice,
  onNotice,
}: {
  claim: Claim;
  notice: string | null;
  onNotice: (msg: string | null) => void;
}) {
  const [draft, setDraft] = useState<CF2PartII_8_to_10_Draft>(() => draftFromPartII(claim.partII));
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyEntryId, setBusyEntryId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save() {
    setError(null);
    onNotice(null);
    const blocking = validateDraft(draft).find((issue) => issue.severity === "error");
    if (blocking) {
      setShowAll(true);
      setError(blocking.message);
      return;
    }
    const formData = new FormData();
    formData.set("claimId", String(claim.id));
    formData.set("version", String(claim.version));
    formData.set("draft", JSON.stringify(draft));
    startTransition(async () => {
      const result = await savePartII810Action(formData);
      if (result.error) setError(result.error);
      else onNotice("Saved.");
    });
  }

  function sendDoctor(entryId: string) {
    setError(null);
    onNotice(null);
    const entry = draft.item10.find((e) => e.id === entryId);
    if (!entry) return;
    if (!entry.coPayMode) {
      setShowAll(true);
      setError("Select a co-pay option (No co-pay or With co-pay) for this doctor before sending.");
      return;
    }
    const blocking = validateDraft(draft).find((issue) => issue.severity === "error");
    if (blocking) {
      setShowAll(true);
      setError(blocking.message);
      return;
    }
    const formData = new FormData();
    formData.set("claimId", String(claim.id));
    formData.set("version", String(claim.version));
    formData.set("professionalId", entryId);
    formData.set("draft", JSON.stringify(draft));
    setBusyEntryId(entryId);
    startTransition(async () => {
      const result = await sendProfessionalForApprovalAction(formData);
      setBusyEntryId(null);
      if (result.error) setError(result.error);
      else onNotice(`Sent to ${entry.printedName || entry.accreditationNo} for approval.`);
    });
  }

  function cancelDoctor(entryId: string) {
    setError(null);
    onNotice(null);
    const formData = new FormData();
    formData.set("claimId", String(claim.id));
    formData.set("version", String(claim.version));
    formData.set("professionalId", entryId);
    setBusyEntryId(entryId);
    startTransition(async () => {
      const result = await cancelProfessionalApprovalAction(formData);
      setBusyEntryId(null);
      if (result.error) setError(result.error);
      else onNotice("Approval request cancelled.");
    });
  }

  return (
    <div className="space-y-4">
      <PartII_8_to_10_Encoder
        value={draft}
        onChange={(next) => {
          setDraft(next);
          onNotice(null);
        }}
        showAllErrors={showAll}
        onSendForApproval={sendDoctor}
        onCancelApproval={cancelDoctor}
        busyEntryId={busyEntryId}
        disabled={isPending}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary" disabled={isPending} onClick={save}>
          {isPending && !busyEntryId ? "Saving…" : "Save items 8 to 10"}
        </button>
        <span className="text-sm text-ink-soft">
          Total co-pay: ₱{computeTotalCoPay(draft.item10).toFixed(2)}
        </span>
        {notice && (
          <span role="status" className="text-sm font-semibold text-link">
            {notice}
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
