import Link from "next/link";
import { Notice } from "@/components/ui";
import { formatTimestamp } from "@/lib/domain/format";
import { REPORTABLE_PARTS } from "@/lib/domain/status";
import type { Claim } from "@/lib/domain/types";

/** What the patient marked as wrong. Links to the stage of each part for the clerk. */
export function CorrectionNotice({ claim, linkToStages = false }: { claim: Claim; linkToStages?: boolean }) {
  const { correction } = claim;
  if (!correction) return null;
  return (
    <div className="mb-6">
      <Notice tone="danger">
        <p className="font-semibold">
          {linkToStages ? "The patient reported a problem" : "You reported a problem"} on{" "}
          {formatTimestamp(correction.reportedAt)}
        </p>
        <ul className="mt-1 list-disc pl-5">
          {correction.parts.map((part) => {
            const { label, stage } = REPORTABLE_PARTS[part];
            return (
              <li key={part}>
                {linkToStages ? (
                  <Link className="link" href={`/main/claims/${claim.id}/edit/${stage}`}>
                    {label}
                  </Link>
                ) : (
                  label
                )}
              </li>
            );
          })}
        </ul>
        <p className="mt-2 break-words whitespace-pre-wrap">“{correction.note}”</p>
      </Notice>
    </div>
  );
}
