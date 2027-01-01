import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { SignForm } from "@/features/cf2/sign-form";
import { requireRole } from "@/lib/auth/session";
import { MEMBERS } from "@/lib/data/accounts";
import { getClaim } from "@/lib/data/claims";
import { getSettings, signingName } from "@/lib/data/part-iii";
import { formatDate, manilaDate } from "@/lib/domain/format";
import { totalsOf } from "@/lib/domain/part-iii-a";

export const metadata: Metadata = { title: "Sign Part III-B" };

export default async function SignPage({ params }: PageProps<"/patient/claims/[id]/sign">) {
  const user = await requireRole("PATIENT");
  const claim = getClaim(user, Number((await params).id));
  const member = MEMBERS.find((m) => m.id === user.memberId);
  if (!claim || !member) notFound();
  if (claim.status !== "PENDING_PATIENT_SIGNATURE" || !claim.partIIIA) {
    redirect(`/patient/claims/${claim.id}`);
  }
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Sign Part III-B"
        intro={
          <>
            Claim {claim.seriesNo}.{" "}
            <Link href={`/patient/claims/${claim.id}`} className="link">
              Back to the charges
            </Link>
          </>
        }
      />
      <SignForm
        key={claim.version}
        claimId={claim.id}
        version={claim.version}
        patientName={signingName(member)}
        totalCoPay={totalsOf(claim.partIIIA).totalCoPay}
        today={formatDate(manilaDate(new Date().toISOString()))}
        signatureStyle={getSettings().signatureStyle}
      />
    </div>
  );
}
