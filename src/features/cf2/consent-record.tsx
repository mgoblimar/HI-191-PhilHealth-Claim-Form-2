import { Facts } from "@/components/ui";
import { CONSENT_TEXT, METHOD_LABELS, REASON_LABELS, RELATIONSHIP_LABELS, SIGNER_LABELS } from "@/lib/domain/consent";
import { formatTimestamp } from "@/lib/domain/format";
import type { Claim } from "@/lib/domain/types";

/** Read-only Part III-B, shown once the claim is signed. */
export function ConsentRecord({ claim }: { claim: Claim }) {
  const signed = claim.partIIIB;
  if (!signed) return null;
  const facts: [string, string][] = [
    ["Signed by", `${signed.printedName} (${SIGNER_LABELS[signed.signerType]})`],
    ["Date signed", formatTimestamp(signed.signedAt)],
    ["How it was signed", METHOD_LABELS[signed.method]],
  ];
  if (signed.relationship) {
    facts.push(["Relationship to the patient", signed.relationshipOther || RELATIONSHIP_LABELS[signed.relationship]]);
  }
  if (signed.reason) {
    facts.push(["Reason for signing on behalf", signed.reasonOther || REASON_LABELS[signed.reason]]);
  }
  if (signed.thumbmarkUsed) {
    facts.push(["Thumbmark used, assisted by", signed.assistingHciRep]);
  }
  return (
    <section className="panel">
      <h2 className="mb-3 text-lg font-bold">Part III-B: Consent to access patient record/s</h2>
      <div className="mb-4 space-y-2 text-sm">
        {CONSENT_TEXT.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      <Facts items={facts} />
      {signed.signatureStyle === "TYPED" && (
        <p className="mt-4 inline-block border-b border-ink pr-10 text-2xl italic">{signed.printedName}</p>
      )}
      {signed.signatureFile && (
        // A private file behind a permission check, so the image optimizer cannot fetch it.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/claims/${claim.id}/files/signature`}
          alt={`Signature of ${signed.printedName}`}
          width={300}
          height={100}
          className="mt-4 border-b border-ink"
        />
      )}
      {signed.consentScan && (
        <p className="no-print mt-4">
          <a className="link" href={`/api/claims/${claim.id}/files/consent`} target="_blank" rel="noreferrer">
            Open the scanned consent
          </a>
        </p>
      )}
    </section>
  );
}
