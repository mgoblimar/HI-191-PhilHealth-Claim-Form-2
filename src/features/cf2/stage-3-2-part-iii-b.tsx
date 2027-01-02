import Link from "next/link";
import { Notice } from "@/components/ui";
import { MEMBERS } from "@/lib/data/accounts";
import { signingName } from "@/lib/data/part-iii";
import { formatTimestamp } from "@/lib/domain/format";
import type { Claim } from "@/lib/domain/types";
import { ClerkConsentForm } from "./clerk-consent-form";
import { ConsentRecord } from "./consent-record";

export function Stage32PartIIIB({ claim }: { claim: Claim }) {
  if (claim.partIIIB) return <ConsentRecord claim={claim} />;

  if (claim.status !== "PENDING_PATIENT_SIGNATURE") {
    return (
      <section className="panel">
        <p>The patient can sign once you send the claim.</p>
        <Link href={`/main/claims/${claim.id}/edit/3-1`} className="link mt-2 inline-block">
          Go to charges
        </Link>
      </section>
    );
  }

  const member = MEMBERS.find((m) => m.id === claim.memberId);
  const form = {
    claimId: claim.id,
    version: claim.version,
    patientName: member ? signingName(member) : "",
  };
  return (
    <div className="space-y-5">
      <Notice>
        <p className="font-semibold">Waiting for the patient to sign in the Patient Portal</p>
        {claim.sentAt && <p>Sent on {formatTimestamp(claim.sentAt)}</p>}
      </Notice>
      <section aria-labelledby="fallback">
        <h2 id="fallback" className="text-lg font-bold">
          If the patient cannot use the portal
        </h2>
        <p className="mb-3 text-ink-soft">Your name is saved in the audit log with either option.</p>
        <div className="space-y-3">
          <details className="panel">
            <summary className="font-semibold">Upload a signed consent form</summary>
            <div className="mt-4">
              <ClerkConsentForm {...form} kind="upload" />
            </div>
          </details>
          <details className="panel">
            <summary className="font-semibold">Record an authorized representative</summary>
            <div className="mt-4">
              <ClerkConsentForm {...form} kind="representative" />
            </div>
          </details>
        </div>
      </section>
    </div>
  );
}
