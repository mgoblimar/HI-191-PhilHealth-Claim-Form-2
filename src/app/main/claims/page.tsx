import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import { ClaimsBrowser } from "@/features/claims/claims-browser";
import { requireRole } from "@/lib/auth/session";
import { MEMBERS } from "@/lib/data/accounts";
import { listClaims } from "@/lib/data/claims";
import { parseStatusFilter, type EnrichedClaimRow } from "@/lib/domain/claims-list";
import { memberName } from "@/lib/domain/format";

export const metadata: Metadata = { title: "Claim Management" };

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default function ClaimManagementPage({ searchParams }: PageProps<"/main/claims">) {
  return (
    <>
      <PageHeader
        title="Claim Management"
        intro="Search, filter, resume drafts, and manage claims of your facility."
        actions={
          <Link href="/main/claims/new" className="btn btn-primary">
            New claim
          </Link>
        }
      />
      <Suspense fallback={<p role="status">Loading claims…</p>}>
        <ClaimManagementContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ClaimManagementContent({
  searchParams,
}: {
  searchParams: PageProps<"/main/claims">["searchParams"];
}) {
  const user = await requireRole("CLERK");
  const params = await searchParams;
  const initialStatus = parseStatusFilter(firstParam(params.status));
  const initialQuery = firstParam(params.q).trim();

  const rows: EnrichedClaimRow[] = listClaims(user).map((claim) => {
    const member = MEMBERS.find((m) => m.id === claim.memberId);
    return {
      claim,
      patientName: member ? memberName(member) : claim.memberId,
      patientPin: claim.memberId,
    };
  });

  return (
    <ClaimsBrowser
      key={`${initialStatus}|${initialQuery}`}
      rows={rows}
      initialStatus={initialStatus}
      initialQuery={initialQuery}
    />
  );
}
