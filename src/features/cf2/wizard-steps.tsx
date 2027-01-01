import Link from "next/link";
import { REPORTABLE_PARTS, WIZARD_STAGES, type StageSlug } from "@/lib/domain/status";
import type { Claim } from "@/lib/domain/types";

export function WizardSteps({ claim, current }: { claim: Claim; current: StageSlug }) {
  const reported = new Set(claim.correction?.parts.map((part) => REPORTABLE_PARTS[part].stage));
  return (
    <nav aria-label="Claim stages" className="mb-6 overflow-x-auto">
      <ol className="grid min-w-2xl grid-cols-6 border-b border-rule">
        {WIZARD_STAGES.map((stage) => (
          <li key={stage.slug}>
            <Link
              href={`/main/claims/${claim.id}/edit/${stage.slug}`}
              aria-current={stage.slug === current ? "step" : undefined}
              className="flex h-full flex-col gap-1 border-b-4 border-transparent px-3 py-2 transition-colors hover:bg-paper aria-[current=step]:border-green aria-[current=step]:bg-yellow-soft"
            >
              <span className="font-display text-xl leading-none font-extrabold">{stage.number}</span>
              <span className="text-sm leading-tight">
                <span className="font-semibold">{stage.title}</span>
                <span className={`block ${reported.has(stage.slug) ? "font-semibold text-danger" : "text-ink-soft"}`}>
                  {reported.has(stage.slug) ? "Problem reported" : stage.part}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
