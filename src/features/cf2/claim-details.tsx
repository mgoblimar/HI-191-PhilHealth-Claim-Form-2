import { Facts } from "@/components/ui";
import { ACCOMMODATION_OPTIONS, DISPOSITION_OPTIONS } from "@/lib/cf2/part2-1-7";
import { FACILITIES, MEMBERS } from "@/lib/data/accounts";
import { getProfessionalSignStatus, PROFESSIONAL_STATUS_LABELS } from "@/lib/domain/doctors";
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
            {partII.professionals.map((doctor, index) => {
              const signStatus = getProfessionalSignStatus(doctor);
              return (
                <li
                  key={doctor.id ?? `${doctor.accreditationNo}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2"
                >
                  <div>
                    <span className="font-medium">{doctor.name || "Unnamed professional"}</span>
                    {doctor.accreditationNo && (
                      <span className="ml-2 text-xs text-ink-soft">({doctor.accreditationNo})</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="text-ink-soft">
                      {doctor.coPay === null ? "No co-pay" : `Co-pay ${peso(doctor.coPay)}`}
                    </span>
                    <span
                      className={`inline-block rounded-sm border px-2 py-0.5 text-xs font-semibold ${
                        signStatus === "SIGNED"
                          ? "border-green bg-green/25 text-ink"
                          : signStatus === "PENDING_SIGNATURE"
                            ? "border-yellow-deep bg-yellow text-ink"
                            : signStatus === "REJECTED"
                              ? "border-danger bg-danger-wash text-danger"
                              : "border-ink/30 bg-ground text-ink-soft"
                      }`}
                    >
                      {PROFESSIONAL_STATUS_LABELS[signStatus]}
                      {signStatus === "SIGNED" && doctor.dateSigned ? ` (${doctor.dateSigned})` : ""}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
