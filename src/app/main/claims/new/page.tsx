import type { Metadata } from "next";
import { startClaim } from "@/app/actions/claims";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth/session";
import { MEMBERS } from "@/lib/data/accounts";
import { memberName } from "@/lib/domain/format";
import { WIZARD_STAGES } from "@/lib/domain/status";

export const metadata: Metadata = { title: "New Claim" };

export default async function NewClaimPage() {
  await requireRole("CLERK");
  return (
    <>
      <PageHeader
        title="New Claim (CF2)"
        intro="Choose the patient to open a draft. You can leave and continue it later from Claim Management."
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="panel">
          <ActionForm action={startClaim} label="Start draft" pendingLabel="Starting…">
            <label htmlFor="memberId" className="font-semibold">
              Patient
            </label>
            <select id="memberId" name="memberId" required defaultValue="" className="field mt-1 mb-4">
              <option value="" disabled>
                Choose a patient
              </option>
              {MEMBERS.map((member) => (
                <option key={member.id} value={member.id}>
                  {memberName(member)}, PIN {member.id}
                </option>
              ))}
            </select>
          </ActionForm>
        </section>
        <section aria-labelledby="stages">
          <h2 id="stages" className="text-lg font-bold">
            What you will fill in
          </h2>
          <ol className="mt-2 divide-y divide-rule border-y border-rule">
            {WIZARD_STAGES.map((stage) => (
              <li key={stage.slug} className="flex gap-4 py-2">
                <span className="w-7 font-display font-bold tabular-nums">{stage.number}</span>
                <span>
                  {stage.title}
                  <span className="block text-sm text-ink-soft">{stage.part}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
