"use client";

import { useState, useTransition } from "react";
import { savePartII810Action } from "@/app/actions/claims";
import { PartII_8_to_10_Encoder } from "@/components/cf2/PartII_8_to_10_Encoder";
import { draftFromPartII } from "@/lib/cf2/part2-8-10-mapping";
import { computeTotalCoPay, validateDraft, type CF2PartII_8_to_10_Draft } from "@/lib/cf2/part2-8-10";
import type { Claim } from "@/lib/domain/types";

/** Stage 2.2: Part II items 8 to 10. Part III-A reads the case rates and item 10 co-pays saved here. */
export function Stage22PartII({ claim }: { claim: Claim }) {
  // Remount when the saved version changes, so the draft restarts from what was saved.
  return <Editor key={`${claim.id}-${claim.version}`} claim={claim} />;
}

function Editor({ claim }: { claim: Claim }) {
  const [draft, setDraft] = useState<CF2PartII_8_to_10_Draft>(() => draftFromPartII(claim.partII));
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  function save() {
    setError(null);
    setSaved(false);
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
      else setSaved(true);
    });
  }

  return (
    <div className="space-y-4">
      <PartII_8_to_10_Encoder
        value={draft}
        onChange={(next) => {
          setDraft(next);
          setSaved(false);
        }}
        showAllErrors={showAll}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary" disabled={isPending} onClick={save}>
          {isPending ? "Saving…" : "Save items 8 to 10"}
        </button>
        <span className="text-sm text-ink-soft">
          Total co-pay: ₱{computeTotalCoPay(draft.item10).toFixed(2)}
        </span>
        {saved && <span className="text-sm font-medium">Saved.</span>}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
