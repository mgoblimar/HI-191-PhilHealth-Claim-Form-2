import { Facts } from "@/components/ui";
import { ACCOMMODATION_OPTIONS, DISPOSITION_OPTIONS } from "@/lib/cf2/part2-1-7";
import { FACILITIES, MEMBERS } from "@/lib/data/accounts";
import { formatDate, memberName, peso } from "@/lib/domain/format";
import type { Claim } from "@/lib/domain/types";

/** Read-only Part I and Part II, shared by the clerk's view and the patient's review. */
export function ClaimDetails({ claim }: { claim: Claim }) {
  const facility = FACILITIES.find((f) => f.id === claim.facilityId);
  const member = MEMBERS.find((m) => m.id === claim.memberId);
  const { partII } = claim;
  const dispositionLabel =
    DISPOSITION_OPTIONS.find((d) => d.value === partII.disposition)?.label ?? partII.disposition;
  const accommodationLabel = ACCOMMODATION_OPTIONS.find(
    (a) => a.value === partII.accommodation,
  )?.label;
  return (
    <div className="space-y-5">
      <section className="panel">
        <h2 className="mb-3 text-lg font-bold">Part I: Health care institution</h2>
        <Facts
          items={[
            ["Name", facility?.name],
            ["Accreditation number (PAN)", facility?.pan],
            ["Address", facility && `${facility.street}, ${facility.city}, ${facility.province}`],
          ]}
        />
      </section>
      <section className="panel">
        <h2 className="mb-3 text-lg font-bold">Part II: Patient confinement</h2>
        <Facts
          items={[
            ["Patient", member && memberName(member)],
            ["PIN", claim.memberId],
            ["Referred by another HCI", partII.referredBy ?? (partII.wasReferred === false ? "No" : undefined)],
            ["Admitted", formatDate(partII.admittedAt)],
            ["Discharged", formatDate(partII.dischargedAt)],
            ["Disposition", dispositionLabel],
            ["Accommodation", accommodationLabel],
            ["Admission diagnosis", partII.admissionDiagnosis],
            [
              "Discharge diagnoses",
              partII.dischargeDiagnoses.map((d) => `${d.description} (${d.icd10})`).join("; "),
            ],
            [
              "Case rates",
              [partII.firstCaseRate, partII.secondCaseRate].filter(Boolean).join(" and "),
            ],
          ]}
        />
        <h3 className="mt-5 font-semibold">Health care professionals</h3>
        {partII.professionals.length === 0 ? (
          <p>—</p>
        ) : (
          <ul className="mt-1 divide-y divide-rule border-y border-rule">
            {partII.professionals.map((doctor) => (
              <li key={doctor.accreditationNo} className="flex flex-wrap justify-between gap-x-6 py-2">
                <span>{doctor.name}</span>
                <span className="text-ink-soft">
                  {doctor.coPay === null ? "No co-pay" : `Co-pay ${peso(doctor.coPay)}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
