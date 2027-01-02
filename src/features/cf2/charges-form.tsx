"use client";

import { useState, useTransition } from "react";
import { saveCharges } from "@/app/actions/part-iii";
import { Notice } from "@/components/ui";
import { getProfessionalSignStatus } from "@/lib/domain/doctors";
import { peso } from "@/lib/domain/format";
import { pfCoPayWarning, totalsOf, validatePartIIIA } from "@/lib/domain/part-iii-a";
import type {
  ClaimProfessional,
  ClaimStatus,
  DiscountRates,
  PartIIIA,
  ReportablePart,
} from "@/lib/domain/types";
import {
  AmountField,
  BreakdownSwitch,
  DiscountFields,
  FormSection,
  OutsideField,
  PaidByFields,
} from "./charges-fields";
import {
  actualOf,
  discountOf,
  HCI_LINES,
  hasUnreadableAmount,
  initialState,
  toPartIIIA,
  type ChargesState,
  type RowKey,
  type RowState,
} from "./charges-state";
import { ChargesTable } from "./charges-table";

export interface ChargesFormProps {
  claimId: number;
  version: number;
  status: ClaimStatus;
  saved: PartIIIA | null;
  professionals: ClaimProfessional[];
  /** From the case rates in Part II item 9. The server computes it again when saving. */
  benefit: Record<RowKey, number>;
  rates: DiscountRates;
  reported: ReportablePart[];
}

/** Starts over from the saved values whenever the claim changes, but keeps the "Saved" message. */
export function ChargesForm(props: ChargesFormProps) {
  const [savedVersion, setSavedVersion] = useState<number | null>(null);
  return (
    <>
      <ChargesEditor key={props.version} {...props} onSaved={() => setSavedVersion(props.version)} />
      <p role="status" className="mt-3 font-semibold text-link">
        {savedVersion !== null && savedVersion >= props.version - 1 && "Charges saved."}
      </p>
    </>
  );
}

function ChargesEditor({
  claimId,
  version,
  status,
  saved,
  professionals,
  benefit,
  rates,
  reported,
  onSaved,
}: ChargesFormProps & { onSaved: () => void }) {
  const [state, setState] = useState<ChargesState>(() => initialState(saved, professionals, rates));
  const [serverError, setServerError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  const update = (patch: Partial<ChargesState>) => setState((current) => ({ ...current, ...patch }));
  const updateRow = (key: RowKey) => (patch: Partial<RowState>) =>
    setState((current) => ({ ...current, [key]: { ...current[key], ...patch } }));

  const partIIIA = toPartIIIA(state, benefit, rates);
  const totals = totalsOf(partIIIA);
  const errors = validatePartIIIA(partIIIA);
  const isUnreadable = hasUnreadableAmount(state);
  const unsignedDoctors = professionals.filter((pro) => getProfessionalSignStatus(pro) !== "SIGNED");
  const problems = [
    ...(isUnreadable ? ["Fix the amounts marked in red."] : []),
    ...Object.values(errors),
    ...(unsignedDoctors.length > 0
      ? [
          `All listed accredited professionals in Part II Item 10 must sign before sending to the patient (${unsignedDoctors
            .map((d) => d.name || d.accreditationNo || "Unnamed professional")
            .join(", ")}).`,
        ]
      : []),
  ];
  const warning = totals.pf.coPay > 0 || professionals.length > 0
    ? pfCoPayWarning(totals.pf.coPay, professionals)
    : null;
  const isSigned = status === "SIGNED" || status === "APPROVED";

  function save(send: boolean) {
    setServerError(undefined);
    startTransition(async () => {
      const result = await saveCharges(claimId, version, partIIIA, send);
      if (result?.error) setServerError(result.error);
      else onSaved();
    });
  }

  return (
    <div className="space-y-5">
      {(isSigned || status === "PENDING_PATIENT_SIGNATURE") && (
        <Notice>
          {isSigned
            ? "The patient already signed this claim. Saving a change removes the signature, and the patient will need to sign again."
            : "This claim is with the patient. Saving a change returns it to draft until you send it again."}
        </Notice>
      )}

      <FormSection
        title="Hospital charges"
        isReported={reported.includes("HCI_CHARGES")}
        actions={
          <BreakdownSwitch
            checked={state.hci.hasBreakdown}
            onChange={(hasBreakdown) =>
              updateRow("hci")({ hasBreakdown, totalText: actualOf(state, "hci").toFixed(2) })
            }
          />
        }
      >
        {state.hci.hasBreakdown ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {HCI_LINES.map(({ key, label }) => (
              <AmountField
                key={key}
                label={label}
                value={state.hciLines[key]}
                onChange={(value) => update({ hciLines: { ...state.hciLines, [key]: value } })}
              />
            ))}
          </div>
        ) : (
          <div className="sm:max-w-xs">
            <AmountField
              label="Total hospital charges"
              value={state.hci.totalText}
              onChange={(totalText) => updateRow("hci")({ totalText })}
            />
          </div>
        )}
        <p className="mt-4 text-right">
          Actual charges <strong className="ml-2 tabular-nums">{peso(partIIIA.hci.actual)}</strong>
        </p>
        <DiscountFields
          row={state.hci}
          amount={discountOf(state, "hci", rates)}
          rates={rates}
          isReported={reported.includes("DISCOUNT")}
          error={errors["hci.discount"]}
          onChange={updateRow("hci")}
        />
      </FormSection>

      <FormSection
        title="Professional fees"
        isReported={reported.includes("PROFESSIONAL_FEES")}
        actions={
          <BreakdownSwitch
            checked={state.pf.hasBreakdown}
            onChange={(hasBreakdown) =>
              updateRow("pf")({ hasBreakdown, totalText: actualOf(state, "pf").toFixed(2) })
            }
          />
        }
      >
        {state.pf.hasBreakdown ? (
          <DoctorLines
            lines={state.pfLines}
            error={errors.pfLines}
            onChange={(pfLines) => update({ pfLines })}
          />
        ) : (
          <div className="sm:max-w-xs">
            <AmountField
              label="Total professional fees"
              value={state.pf.totalText}
              onChange={(totalText) => updateRow("pf")({ totalText })}
            />
          </div>
        )}
        <p className="mt-4 text-right">
          Actual charges <strong className="ml-2 tabular-nums">{peso(partIIIA.pf.actual)}</strong>
        </p>
        <DiscountFields
          row={state.pf}
          amount={discountOf(state, "pf", rates)}
          rates={rates}
          isReported={reported.includes("DISCOUNT")}
          error={errors["pf.discount"]}
          onChange={updateRow("pf")}
        />
      </FormSection>

      <FormSection title="Bought outside the hospital charges" isReported={reported.includes("OUTSIDE_PURCHASES")}>
        <div className="grid gap-6 sm:grid-cols-2">
          <OutsideField
            label="Medicines and medical supplies"
            value={state.drugsOutside}
            error={errors.drugsOutside}
            onChange={(drugsOutside) => update({ drugsOutside })}
          />
          <OutsideField
            label="Diagnostic and laboratory tests"
            value={state.diagnosticsOutside}
            error={errors.diagnosticsOutside}
            onChange={(diagnosticsOutside) => update({ diagnosticsOutside })}
          />
        </div>
      </FormSection>

      <FormSection title="Co-pay">
        {benefit.hci + benefit.pf === 0 && (
          <div className="mb-4">
            <Notice>Part II has no case rate from Settings yet, so the PhilHealth benefit is ₱0.00.</Notice>
          </div>
        )}
        <ChargesTable partIIIA={partIIIA} showPayers={false} />
        {totals.hci.coPay > 0 && (
          <PaidByFields
            legend="Hospital co-pay is paid by"
            row={state.hci}
            error={errors["hci.paidBy"] ?? errors["hci.paidByOthers"]}
            onChange={updateRow("hci")}
          />
        )}
        {totals.pf.coPay > 0 && (
          <PaidByFields
            legend="Professional fee co-pay is paid by"
            row={state.pf}
            error={errors["pf.paidBy"] ?? errors["pf.paidByOthers"]}
            onChange={updateRow("pf")}
          />
        )}
        {warning && (
          <div className="mt-4">
            <Notice>{warning}</Notice>
          </div>
        )}
        {totals.grandTotalActual > 0 && (
          <p className="mt-4 text-sm text-ink-soft">
            {totals.option === 1
              ? "On the form: the PhilHealth benefit is enough to cover hospital and professional fee charges."
              : "On the form: the benefit was used up before the co-pay, or there were purchases outside it."}
          </p>
        )}
      </FormSection>

      <div className="panel flex flex-wrap items-center justify-between gap-4 border-t-4 border-t-green">
        <p>
          Total co-pay
          <strong className="ml-3 font-display text-2xl">{peso(totals.totalCoPay)}</strong>
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={isPending || isUnreadable}
            onClick={() => save(false)}
          >
            Save draft
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={isPending || problems.length > 0}
            onClick={() => save(true)}
          >
            {isPending ? "Saving…" : "Send to patient"}
          </button>
        </div>
        {problems.length > 0 && (
          <div className="w-full border-t border-rule pt-3">
            <p className="font-semibold">Before you can send this claim:</p>
            <ul className="list-disc pl-5">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
        )}
        {serverError && (
          <p role="alert" className="w-full font-medium text-danger">
            {serverError}
          </p>
        )}
      </div>
    </div>
  );
}

function DoctorLines({
  lines,
  error,
  onChange,
}: {
  lines: ChargesState["pfLines"];
  error?: string;
  onChange: (lines: ChargesState["pfLines"]) => void;
}) {
  const change = (id: number, patch: Partial<ChargesState["pfLines"][number]>) =>
    onChange(lines.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  const nextId = Math.max(-1, ...lines.map((line) => line.id)) + 1;
  return (
    <div className="space-y-3">
      {lines.map((line, index) => (
        <div key={line.id} className="grid items-start gap-3 sm:grid-cols-[2fr_1fr_auto]">
          <label className="text-sm font-medium">
            Doctor {index + 1}
            <input
              className="field mt-1 font-normal"
              maxLength={120}
              value={line.doctor}
              onChange={(event) => change(line.id, { doctor: event.target.value })}
            />
          </label>
          <AmountField label="Fee" value={line.amount} onChange={(amount) => change(line.id, { amount })} />
          <button
            type="button"
            className="link justify-self-start text-sm sm:mt-8"
            aria-label={`Remove doctor ${index + 1}`}
            onClick={() => onChange(lines.filter((other) => other.id !== line.id))}
          >
            Remove
          </button>
        </div>
      ))}
      {error && <p className="text-sm text-danger">{error}</p>}
      <button
        type="button"
        className="link text-sm"
        onClick={() => onChange([...lines, { id: nextId, doctor: "", amount: "" }])}
      >
        Add a doctor
      </button>
    </div>
  );
}
