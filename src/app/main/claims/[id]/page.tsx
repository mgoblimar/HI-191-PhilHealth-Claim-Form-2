import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, StatusBadge } from "@/components/ui";
import { ChargesSummary } from "@/features/cf2/charges-summary";
import { ClaimDetails } from "@/features/cf2/claim-details";
import { ConsentRecord } from "@/features/cf2/consent-record";
import { CorrectionNotice } from "@/features/cf2/correction-notice";
import { requireRole } from "@/lib/auth/session";
import { getClaim } from "@/lib/data/claims";

export const metadata: Metadata = { title: "View claim" };

export default async function ViewClaimPage({ params }: PageProps<"/main/claims/[id]">) {
  const user = await requireRole("CLERK");
  const claim = getClaim(user, Number((await params).id));
  if (!claim) notFound();
  return (
    <>
      <PageHeader
        title={`Claim ${claim.seriesNo}`}
        intro={<StatusBadge status={claim.status} />}
        actions={
          claim.status !== "SUBMITTED" && (
            <Link href={`/main/claims/${claim.id}/edit/1`} className="btn btn-primary">
              Edit claim
            </Link>
          )
        }
      />
      <CorrectionNotice claim={claim} linkToStages />
      <div className="space-y-5">
        <ClaimDetails claim={claim} />
        <ChargesSummary partIIIA={claim.partIIIA} />
        <ConsentRecord claim={claim} />
      </div>
    </>
  );
}
