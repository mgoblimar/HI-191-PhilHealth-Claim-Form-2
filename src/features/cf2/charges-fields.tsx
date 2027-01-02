"use client";

import { useId } from "react";
import type { ReactNode } from "react";
import { parseAmount } from "@/lib/domain/part-iii-a";
import type { DiscountRates, DiscountType } from "@/lib/domain/types";
import type { RowState } from "./charges-state";

interface AmountFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: ReactNode;
  disabled?: boolean;
}

export function AmountField({ label, value, onChange, error, hint, disabled }: AmountFieldProps) {
  const id = useId();
  const message = parseAmount(value) === null ? "Use numbers with at most two decimals." : error;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative mt-1">
        <span aria-hidden className="absolute top-1/2 left-3 -translate-y-1/2 text-ink-soft">
          ₱
        </span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          className="field pl-8 text-right tabular-nums"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={message ? true : undefined}
          aria-describedby={message || hint ? `${id}-note` : undefined}
        />
      </div>
      {(message || hint) && (
        <p id={`${id}-note`} className={`mt-1 text-sm ${message ? "text-danger" : "text-ink-soft"}`}>
          {message ?? hint}
        </p>
      )}
    </div>
  );
}

/** A section of the form, outlined when the patient reported a problem with it. */
export function FormSection({
  title,
  isReported = false,
  actions,
  children,
}: {
  title: string;
  isReported?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`panel ${isReported ? "border-2 border-danger" : ""}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id={id} className="text-lg font-bold">
          {title}
          {isReported && (
            <span className="ml-3 rounded-sm bg-danger-wash px-2 py-0.5 font-sans text-sm text-danger">
              Patient reported a problem here
            </span>
          )}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function BreakdownSwitch({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="size-4 accent-link"
        checked={!checked}
        onChange={(event) => onChange(!event.target.checked)}
      />
      Type the total only
    </label>
  );
}

const DISCOUNT_LABELS: Record<DiscountType, string> = {
  NONE: "No discount",
  SENIOR: "Senior citizen",
  PWD: "Person with disability (PWD)",
  PERSONAL: "Personal discount",
};

interface DiscountFieldsProps {
  row: RowState;
  amount: number;
  rates: DiscountRates;
  isReported: boolean;
  error?: string;
  onChange: (patch: Partial<RowState>) => void;
}

export function DiscountFields({ row, amount, rates, isReported, error, onChange }: DiscountFieldsProps) {
  const id = useId();
  const { discountType, discountText } = row;
  const rate = discountType === "NONE" ? null : rates[discountType];
  return (
    <div
      className={`mt-5 grid items-start gap-4 border-t pt-4 sm:grid-cols-2 ${isReported ? "border-t-2 border-danger" : "border-rule"}`}
    >
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          Discount{isReported && <span className="ml-2 text-danger">(reported by the patient)</span>}
        </label>
        <select
          id={id}
          className="field mt-1"
          value={discountType}
          onChange={(event) =>
            onChange({ discountType: event.target.value as DiscountType, discountText: null })
          }
        >
          {Object.entries(DISCOUNT_LABELS).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <AmountField
        label="Discount amount"
        value={discountText ?? (amount === 0 ? "" : amount.toFixed(2))}
        disabled={discountType === "NONE"}
        error={error}
        onChange={(text) => onChange({ discountText: text })}
        hint={
          rate === null ? undefined : discountText === null ? (
            `${rate}% of the actual charge. You can change it.`
          ) : (
            <button type="button" className="link" onClick={() => onChange({ discountText: null })}>
              Use {rate}% again
            </button>
          )
        }
      />
    </div>
  );
}

interface PaidByProps {
  legend: string;
  row: RowState;
  error?: string;
  onChange: (patch: Partial<RowState>) => void;
}

export function PaidByFields({ legend, row, error, onChange }: PaidByProps) {
  const id = useId();
  const box = "size-4 accent-link";
  return (
    <fieldset className="mt-4" aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className={box}
            checked={row.paidByMember}
            onChange={(event) => onChange({ paidByMember: event.target.checked })}
          />
          Member/Patient
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className={box}
            checked={row.paidByHmo}
            onChange={(event) => onChange({ paidByHmo: event.target.checked })}
          />
          HMO
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className={box}
            checked={row.paidByOthers !== null}
            onChange={(event) => onChange({ paidByOthers: event.target.checked ? "" : null })}
          />
          Others
        </label>
        {row.paidByOthers !== null && (
          <input
            className="field max-w-72"
            aria-label={`${legend} Others, please specify`}
            placeholder="PCSO, promissory note, etc."
            maxLength={120}
            value={row.paidByOthers}
            onChange={(event) => onChange({ paidByOthers: event.target.value })}
          />
        )}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}

interface OutsideFieldProps {
  label: string;
  value: string | null;
  error?: string;
  onChange: (value: string | null) => void;
}

export function OutsideField({ label, value, error, onChange }: OutsideFieldProps) {
  return (
    <fieldset>
      <legend className="font-medium">{label}</legend>
      <label className="my-2 flex items-center gap-2">
        <input
          type="checkbox"
          className="size-4 accent-link"
          checked={value === null}
          onChange={(event) => onChange(event.target.checked ? null : "")}
        />
        None
      </label>
      {value !== null && (
        <AmountField label="Total amount" value={value} error={error} onChange={onChange} />
      )}
    </fieldset>
  );
}
