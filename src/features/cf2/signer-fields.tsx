"use client";

import { useId, useState } from "react";
import { REASON_LABELS, RELATIONSHIP_LABELS, SIGNER_LABELS } from "@/lib/domain/consent";
import type { SignerType } from "@/lib/domain/types";

interface SignerFieldsProps {
  /** One option hides the choice. */
  signerTypes: SignerType[];
  /** The patient's name from the member record. */
  patientName: string;
  /** True in the portal, where the patient's own name cannot be changed. */
  lockPatientName?: boolean;
  onChange?: (signer: { name: string; thumbmarkUsed: boolean }) => void;
}

/** Who signs Part III-B, as on the form. Field names match consentSchema. */
export function SignerFields({ signerTypes, patientName, lockPatientName = false, onChange }: SignerFieldsProps) {
  const id = useId();
  const [signerType, setSignerType] = useState(signerTypes[0]);
  const [name, setName] = useState(signerTypes[0] === "REPRESENTATIVE" ? "" : patientName);
  const [thumbmarkUsed, setThumbmarkUsed] = useState(false);
  const [relationship, setRelationship] = useState("");
  const [reason, setReason] = useState("");
  const isRepresentative = signerType === "REPRESENTATIVE";

  function chooseSigner(type: SignerType) {
    const nextName = type === "REPRESENTATIVE" ? "" : patientName;
    setSignerType(type);
    setName(nextName);
    onChange?.({ name: nextName, thumbmarkUsed });
  }

  return (
    <div className="space-y-4">
      {signerTypes.length === 1 ? (
        <input type="hidden" name="signerType" value={signerType} />
      ) : (
        <fieldset>
          <legend className="font-semibold">Who is signing?</legend>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
            {signerTypes.map((type) => (
              <label key={type} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="signerType"
                  value={type}
                  className="size-4 accent-link"
                  checked={signerType === type}
                  onChange={() => chooseSigner(type)}
                />
                {SIGNER_LABELS[type]}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div>
        <label htmlFor={`${id}-name`} className="font-semibold">
          Printed name {isRepresentative && "of the representative"}
        </label>
        <input
          id={`${id}-name`}
          name="printedName"
          required
          maxLength={120}
          className="field mt-1"
          value={name}
          readOnly={lockPatientName && !isRepresentative}
          onChange={(event) => {
            setName(event.target.value);
            onChange?.({ name: event.target.value, thumbmarkUsed });
          }}
        />
      </div>

      {isRepresentative && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-relationship`} className="font-semibold">
              Relationship to the patient
            </label>
            <select
              id={`${id}-relationship`}
              name="relationship"
              required
              className="field mt-1"
              value={relationship}
              onChange={(event) => setRelationship(event.target.value)}
            >
              <option value="">Choose one</option>
              {Object.entries(RELATIONSHIP_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {relationship === "OTHERS" && (
              <input
                name="relationshipOther"
                required
                maxLength={120}
                aria-label="Specify the relationship"
                placeholder="Specify the relationship"
                className="field mt-2"
              />
            )}
          </div>
          <div>
            <label htmlFor={`${id}-reason`} className="font-semibold">
              Reason for signing on behalf of the patient
            </label>
            <select
              id={`${id}-reason`}
              name="reason"
              required
              className="field mt-1"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            >
              <option value="">Choose one</option>
              {Object.entries(REASON_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {reason === "OTHER" && (
              <input
                name="reasonOther"
                required
                maxLength={120}
                aria-label="Specify the reason"
                placeholder="Specify the reason"
                className="field mt-2"
              />
            )}
          </div>
        </div>
      )}

      <div>
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            name="thumbmarkUsed"
            className="mt-1 size-4 shrink-0 accent-link"
            checked={thumbmarkUsed}
            onChange={(event) => {
              setThumbmarkUsed(event.target.checked);
              onChange?.({ name, thumbmarkUsed: event.target.checked });
            }}
          />
          <span>
            The signer cannot write and will use a right thumbmark, assisted by a facility
            representative
          </span>
        </label>
        {thumbmarkUsed && (
          <div className="mt-3">
            <label htmlFor={`${id}-assist`} className="font-semibold">
              Name of the facility representative who is assisting
            </label>
            <input id={`${id}-assist`} name="assistingHciRep" required maxLength={120} className="field mt-1" />
          </div>
        )}
      </div>
    </div>
  );
}
