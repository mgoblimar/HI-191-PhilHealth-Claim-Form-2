import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { PageHeader, StatusBadge } from "@/components/ui";
import { CorrectionNotice } from "@/features/cf2/correction-notice";
import { Stage1PartI } from "@/features/cf2/stage-1-part-i";
import { Stage21PartII } from "@/features/cf2/stage-2-1-part-ii";
import { Stage22PartII } from "@/features/cf2/stage-2-2-part-ii";
import { Stage31PartIIIA } from "@/features/cf2/stage-3-1-part-iii-a";
import { Stage32PartIIIB } from "@/features/cf2/stage-3-2-part-iii-b";
import { Stage4PartIV } from "@/features/cf2/stage-4-part-iv";
import { WizardSteps } from "@/features/cf2/wizard-steps";
import { requireRole } from "@/lib/auth/session";
import { MEMBERS } from "@/lib/data/accounts";
import { getClaim } from "@/lib/data/claims";
import { memberName } from "@/lib/domain/format";
import { WIZARD_STAGES, type StageSlug } from "@/lib/domain/status";
import type { Claim } from "@/lib/domain/types";

export const metadata: Metadata = { title: "Edit claim" };

/** Each stage lives in its own file, so group members can work without conflicts. */
const STAGES: Record<StageSlug, (props: { claim: Claim }) => ReactNode> = {
  "1": Stage1PartI,
  "2-1": Stage21PartII,
  "2-2": Stage22PartII,
  "3-1": Stage31PartIIIA,
  "3-2": Stage32PartIIIB,
  "4": Stage4PartIV,
};

export default async function EditClaimPage({ params }: PageProps<"/main/claims/[id]/edit/[stage]">) {
  const user = await requireRole("CLERK");
  const { id, stage: slug } = await params;
  const claim = getClaim(user, Number(id));
  const index = WIZARD_STAGES.findIndex((stage) => stage.slug === slug);
  if (!claim || index === -1) notFound();
  if (claim.status === "SUBMITTED") redirect(`/main/claims/${claim.id}`);

  const stage = WIZARD_STAGES[index];
  const previous = WIZARD_STAGES[index - 1];
  const next = WIZARD_STAGES[index + 1];
  const member = MEMBERS.find((m) => m.id === claim.memberId);
  const StageForm = STAGES[stage.slug];

  return (
    <>
      <PageHeader
        title={`Claim ${claim.seriesNo}`}
        intro={
          <span className="flex flex-wrap items-center gap-3">
            {member && memberName(member)} <StatusBadge status={claim.status} />
          </span>
        }
      />
      <WizardSteps claim={claim} current={stage.slug} />
      <CorrectionNotice claim={claim} linkToStages />
      <StageForm claim={claim} />
      <nav aria-label="Previous and next stage" className="mt-8 flex justify-between gap-4">
        {previous ? (
          <Link className="link" href={`/main/claims/${claim.id}/edit/${previous.slug}`}>
            Back to {previous.title.toLowerCase()}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link className="link" href={`/main/claims/${claim.id}/edit/${next.slug}`}>
            Next: {next.title.toLowerCase()}
          </Link>
        )}
      </nav>
    </>
  );
}
