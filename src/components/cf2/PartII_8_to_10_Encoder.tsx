"use client";

import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  findDirectoryProfessional,
  findDoctorUser,
  formatDoctorPrintedName,
  manilaDateMmDdYyyy,
  PROFESSIONAL_STATUS_LABELS,
  searchDirectoryProfessionals,
} from "@/lib/domain/doctors";
import type { ProfessionalSignStatus } from "@/lib/domain/types";
import { SignatureDialog } from "./SignatureDialog";
import {
  DATE_FORMAT_LABEL,
  MCP_VISIT_COUNT,
  NEWBORN_CARE_ITEMS,
  REPETITIVE_PROCEDURES,
  computeTotalCoPay,
  createProfessionalEntry,
  dateFormatError,
  formatAccreditationNo,
  formatDateInput,
  formatPhp,
  normalizeUpper,
  sanitizeAmount,
  validateDraft,
  type CF2PartII_8_to_10_Draft,
  type ProfessionalFeeEntry,
  type SpecialConsiderationsState,
  type ValidationIssue,
} from "@/lib/cf2/part2-8-10";

export type {
  CF2PartII_8_to_10_Draft,
  ProfessionalFeeEntry,
  SpecialConsiderationsState,
  PhilHealthBenefitsState,
  CoPayMode,
  TbDotsPhase,
  ValidationIssue,
} from "@/lib/cf2/part2-8-10";

export interface PartII_8_to_10_EncoderProps {
  value: CF2PartII_8_to_10_Draft;
  onChange: (draft: CF2PartII_8_to_10_Draft) => void;
  /** Force-reveal all inline errors/warnings (e.g. after "Validate Draft"). */
  showAllErrors?: boolean;
  /** Per-card callback to save the draft and send a single doctor's entry to their portal account. */
  onSendForApproval?: (entryId: string) => void;
  /** Per-card callback to cancel a pending doctor signature request. */
  onCancelApproval?: (entryId: string) => void;
  /** ID of the professional card currently submitting a per-doctor action, or true if global save is pending. */
  busyEntryId?: string | null;
  disabled?: boolean;
}

/* ------------------------------------------------------------------ */
/* Small UI primitives                                                */
/* ------------------------------------------------------------------ */

const inputBase =
  "w-full min-h-10 rounded border px-3 py-2 text-ink outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-ground disabled:text-ink-soft";

function inputCls(state: "ok" | "error" | "warning") {
  if (state === "error") return `${inputBase} border-danger bg-danger-wash focus:ring-danger/40`;
  if (state === "warning") return `${inputBase} border-yellow-deep bg-notice-wash focus:ring-yellow-deep`;
  return `${inputBase} border-ink/40 bg-paper focus:ring-green`;
}

function Message({ issue }: { issue?: ValidationIssue }) {
  if (!issue) return null;
  return (
    <p
      role={issue.severity === "error" ? "alert" : undefined}
      className={`mt-0.5 text-xs ${issue.severity === "error" ? "text-danger" : "text-ink-soft"}`}
    >
      {issue.message}
    </p>
  );
}

function FieldShell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-0.5 block text-xs font-medium text-ink-soft">{label}</span>
      {children}
    </label>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  issue?: ValidationIssue;
  reveal?: boolean;
  placeholder?: string;
  upper?: boolean;
  disabled?: boolean;
  inputMode?: "text" | "numeric" | "decimal";
  maxLength?: number;
  prefix?: string;
}

function TextField({
  label,
  value,
  onChange,
  issue,
  reveal,
  placeholder,
  upper = true,
  disabled,
  inputMode,
  maxLength,
  prefix,
}: TextFieldProps) {
  const [touched, setTouched] = useState(false);
  const visible = issue && (touched || reveal) ? issue : undefined;
  const input = (
    <input
      type="text"
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      inputMode={inputMode}
      maxLength={maxLength}
      autoComplete="off"
      spellCheck={false}
      aria-invalid={visible?.severity === "error" || undefined}
      onBlur={() => setTouched(true)}
      onChange={(e) => onChange(upper ? normalizeUpper(e.target.value) : e.target.value)}
      className={`${inputCls(visible ? visible.severity : "ok")} ${upper ? "uppercase" : ""} ${prefix ? "pl-6" : ""}`}
    />
  );
  return (
    <FieldShell label={label}>
      {prefix ? (
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-2 flex items-center text-sm text-ink-soft">
            {prefix}
          </span>
          {input}
        </div>
      ) : (
        input
      )}
      <Message issue={visible} />
    </FieldShell>
  );
}

function DateField({
  label,
  value,
  onChange,
  issue,
  reveal,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  issue?: ValidationIssue;
  reveal?: boolean;
  disabled?: boolean;
}) {
  const [touched, setTouched] = useState(false);
  const visible = issue && (touched || reveal) ? issue : undefined;
  return (
    <FieldShell label={label}>
      <input
        type="text"
        value={value}
        disabled={disabled}
        inputMode="numeric"
        maxLength={10}
        placeholder="MM-DD-YYYY"
        autoComplete="off"
        aria-invalid={visible?.severity === "error" || undefined}
        onBlur={() => setTouched(true)}
        onChange={(e) => onChange(formatDateInput(e.target.value))}
        className={inputCls(visible ? visible.severity : "ok")}
      />
      <Message issue={visible} />
    </FieldShell>
  );
}

function Check({
  checked,
  onChange,
  children,
  className = "",
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex cursor-pointer items-center gap-2 text-sm text-ink ${className}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 shrink-0 accent-green-deep"
      />
      <span>{children}</span>
    </label>
  );
}

function Package({
  code,
  title,
  enabled,
  onToggle,
  children,
}: {
  code: string;
  title: string;
  enabled: boolean;
  onToggle: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <section
      className={`rounded-md border ${enabled ? "border-green bg-paper shadow-sm" : "border-rule bg-ground"}`}
    >
      <label className="flex cursor-pointer items-center gap-3 px-3 py-2">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => onToggle(e.target.checked)}
          className="size-4 accent-green-deep"
        />
        <span className="rounded bg-green/25 px-1.5 py-0.5 text-xs font-bold text-ink">{code}</span>
        <span className="text-sm font-semibold text-ink">{title}</span>
      </label>
      {enabled && <div className="border-t border-rule px-3 py-3">{children}</div>}
    </section>
  );
}

function ItemHeading({ no, title, hint }: { no: string; title: string; hint?: string }) {
  return (
    <header className="mb-4 flex flex-wrap items-baseline gap-2">
      <span className="rounded bg-green px-2 py-0.5 text-sm font-bold text-ink">{no}</span>
      <h2 className="text-lg font-bold">{title}</h2>
      {hint && <span className="text-xs text-ink-soft">{hint}</span>}
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Session date list (8.a)                                            */
/* ------------------------------------------------------------------ */

function SessionDates({
  dates,
  onChange,
  issueFor,
}: {
  dates: string[];
  onChange: (dates: string[]) => void;
  issueFor: (index: number) => ValidationIssue | undefined;
}) {
  const [pending, setPending] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const commit = () => {
    if (!pending) return;
    const e = dateFormatError(pending);
    if (e) {
      setHint(e);
      return;
    }
    setHint(null);
    onChange([...dates, pending]);
    setPending("");
    inputRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commit();
    } else if (e.key === "Backspace" && pending === "" && dates.length > 0) {
      onChange(dates.slice(0, -1));
    }
  };

  return (
    <div className="mt-2 ml-6">
      <div className="flex flex-wrap items-center gap-1.5">
        {dates.map((d, i) => {
          const bad = issueFor(i);
          return (
            <span
              key={`${d}-${i}`}
              title={bad?.message}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${
                bad ? "border-danger bg-danger-wash text-danger" : "border-ink/40 bg-ground text-ink"
              }`}
            >
              {d}
              <button
                type="button"
                aria-label={`Remove session date ${d}`}
                onClick={() => onChange(dates.filter((_, idx) => idx !== i))}
                className="rounded px-0.5 text-ink-soft hover:bg-rule hover:text-ink"
              >
                ×
              </button>
            </span>
          );
        })}
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          maxLength={10}
          value={pending}
          placeholder="MM-DD-YYYY ⏎"
          aria-label="Add session date"
          onChange={(e) => {
            setPending(formatDateInput(e.target.value));
            setHint(null);
          }}
          onKeyDown={onKeyDown}
          className="w-36 rounded border border-ink/40 bg-paper px-2 py-1 text-xs outline-none focus:ring-2 focus:ring-green"
        />
        <button
          type="button"
          onClick={commit}
          className="rounded border border-ink/30 px-2 py-1 text-xs font-semibold text-link hover:bg-ground"
        >
          + Add
        </button>
      </div>
      {hint && <p className="mt-1 text-xs text-danger">{hint}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                     */
/* ------------------------------------------------------------------ */

const SIGN_STATUS_STYLES: Record<ProfessionalSignStatus, string> = {
  NOT_SENT: "border-ink/30 bg-ground text-ink-soft",
  PENDING_SIGNATURE: "border-yellow-deep bg-yellow text-ink",
  SIGNED: "border-green bg-green/25 text-ink",
  REJECTED: "border-danger bg-danger-wash text-danger",
};

function PrintedNameAutocompleteField({
  listId,
  value,
  disabled,
  onChange,
  onSelectDoctor,
}: {
  listId: string;
  value: string;
  disabled?: boolean;
  onChange: (printedName: string) => void;
  onSelectDoctor: (accreditationNo: string, printedName: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const results = useMemo(() => searchDirectoryProfessionals(value), [value]);
  const showMenu = open && !disabled;

  const choose = (accreditationNo: string, displayName: string) => {
    onSelectDoctor(accreditationNo, formatDoctorPrintedName(displayName));
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!showMenu) {
      if (e.key === "ArrowDown") {
        setOpen(true);
        setActiveIndex(0);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (results.length > 0) setActiveIndex((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (results.length > 0) setActiveIndex((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === "Enter" && results[activeIndex]) {
      e.preventDefault();
      choose(results[activeIndex].accreditationNo, results[activeIndex].name);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <FieldShell label="Printed Name">
        <div className="relative">
          <input
            type="text"
            role="combobox"
            aria-expanded={showMenu}
            aria-autocomplete="list"
            aria-controls={showMenu ? listId : undefined}
            value={value}
            disabled={disabled}
            placeholder="LAST NAME, FIRST NAME M.I., MD"
            autoComplete="off"
            spellCheck={false}
            onFocus={() => {
              if (!disabled) {
                setOpen(true);
                setActiveIndex(0);
              }
            }}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            onChange={(e) => {
              onChange(normalizeUpper(e.target.value));
              setOpen(true);
              setActiveIndex(0);
            }}
            className={`${inputCls("ok")} pr-8 uppercase`}
          />
          {!disabled && (
            <button
              type="button"
              tabIndex={-1}
              aria-label={showMenu ? "Hide doctor options" : "Show doctor options"}
              onMouseDown={(e) => {
                e.preventDefault();
                setOpen((o) => !o);
                setActiveIndex(0);
              }}
              className="absolute inset-y-0 right-1 flex items-center px-2 text-xs text-ink-soft hover:text-ink"
            >
              ▾
            </button>
          )}
        </div>
      </FieldShell>

      {showMenu && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Accredited doctors"
          className="absolute right-0 left-0 z-20 mt-1 max-h-56 divide-y divide-rule overflow-y-auto rounded-md border border-ink/40 bg-paper shadow-lg"
        >
          {results.map((pro, idx) => {
            const isAccredited = pro.status === "ACCREDITED";
            const printed = formatDoctorPrintedName(pro.name);
            const isActive = idx === activeIndex;
            return (
              <li
                key={pro.id}
                role="option"
                aria-selected={isActive}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseDown={(ev) => {
                  ev.preventDefault();
                  choose(pro.accreditationNo, pro.name);
                }}
                className={`flex cursor-pointer items-start justify-between gap-2 px-3 py-2 text-xs ${
                  isActive ? "bg-ground" : "hover:bg-ground"
                }`}
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{printed}</p>
                  <p className="truncate text-ink-soft">
                    {pro.name} · {pro.accreditationNo} · {pro.specialty}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                    isAccredited
                      ? "border-green bg-green/20 text-ink"
                      : "border-danger bg-danger-wash text-danger"
                  }`}
                >
                  {pro.status}
                </span>
              </li>
            );
          })}
          {results.length === 0 && (
            <li className="px-3 py-2 text-xs text-ink-soft">
              No matching doctor in directory — keep typing to enter manually.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

export function PartII_8_to_10_Encoder({
  value,
  onChange,
  showAllErrors = false,
  onSendForApproval,
  onCancelApproval,
  busyEntryId = null,
  disabled = false,
}: PartII_8_to_10_EncoderProps) {
  const { item8, item9, item10 } = value;

  const issues = useMemo(() => validateDraft(value), [value]);
  const issueMap = useMemo(() => {
    const m = new Map<string, ValidationIssue>();
    for (const i of issues) if (!m.has(i.path)) m.set(i.path, i);
    return m;
  }, [issues]);
  const issue = (path: string) => issueMap.get(path);

  const coPayTotal = useMemo(() => computeTotalCoPay(item10), [item10]);
  const coPayCount = item10.filter((e) => e.coPayMode === "WITH_COPAY").length;

  /* ---- update helpers ---- */
  const setItem8 = (patch: Partial<SpecialConsiderationsState>) =>
    onChange({ ...value, item8: { ...item8, ...patch } });

  const setPf = (id: string, patch: Partial<ProfessionalFeeEntry>) =>
    onChange({
      ...value,
      item10: item10.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    });

  const addPf = () => onChange({ ...value, item10: [...item10, createProfessionalEntry()] });
  const removePf = (id: string) => {
    if (item10.length <= 1) return;
    onChange({ ...value, item10: item10.filter((e) => e.id !== id) });
  };

  const [signingId, setSigningId] = useState<string | null>(null);

  const nb = item8.newborn;
  const ab = item8.animalBite;

  return (
    <div className="space-y-6">
      {/* ============================ ITEM 8 ============================ */}
      <section className="panel" aria-label="Item 8 Special Considerations">
        <ItemHeading no="8" title="Special Considerations" hint="Enable only the packages that apply" />

        <div className="space-y-3">
          {/* 8.a */}
          <section className="rounded-md border border-ink/40 bg-paper">
            <div className="flex flex-wrap items-center gap-3 px-3 py-2">
              <span className="rounded bg-green/25 px-1.5 py-0.5 text-xs font-bold text-ink">8.a</span>
              <span className="text-sm font-semibold text-ink">Repetitive Procedures</span>
              <span className="text-xs text-ink-soft">
                Check and enumerate session dates [{DATE_FORMAT_LABEL}]. For chemotherapy, verify the
                applicable PhilHealth guidelines.
              </span>
            </div>
            <div className="grid gap-x-6 gap-y-2 border-t border-rule px-3 py-3 md:grid-cols-2">
              {REPETITIVE_PROCEDURES.map(({ key, label }) => {
                const p = item8.repetitive[key];
                const setP = (next: typeof p) =>
                  setItem8({ repetitive: { ...item8.repetitive, [key]: next } });
                return (
                  <div key={key} className="rounded border border-transparent py-1">
                    <Check checked={p.checked} onChange={(c) => setP({ ...p, checked: c })}>
                      <span className="font-medium">{label}</span>
                      {p.checked && (
                        <span className="ml-2 text-xs text-ink-soft">
                          {p.dates.length} session{p.dates.length === 1 ? "" : "s"}
                        </span>
                      )}
                    </Check>
                    {p.checked && (
                      <>
                        <SessionDates
                          dates={p.dates}
                          onChange={(dates) => setP({ ...p, dates })}
                          issueFor={(i) => issue(`item8.repetitive.${key}.dates.${i}`)}
                        />
                        {key === "chemotherapy" && (
                          <div className="mt-2 ml-6 max-w-40">
                            <TextField
                              label="Cycle No."
                              value={p.cycleNo ?? ""}
                              inputMode="numeric"
                              maxLength={3}
                              onChange={(v) => setP({ ...p, cycleNo: v.replace(/\D/g, "") })}
                              issue={issue("item8.repetitive.chemotherapy.cycleNo")}
                              reveal={showAllErrors}
                              placeholder="e.g. 1"
                            />
                          </div>
                        )}
                        {key === "chemotherapy" && (
                          <p className="mt-1 ml-6 text-xs text-ink-soft">
                            Verify chemotherapy guidelines before encoding session dates.
                          </p>
                        )}
                        {showAllErrors && issue(`item8.repetitive.${key}`) && (
                          <div className="ml-6">
                            <Message issue={issue(`item8.repetitive.${key}`)} />
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 8.b */}
          <Package
            code="8.b"
            title="Z-Benefit Package"
            enabled={item8.zBenefit.enabled}
            onToggle={(enabled) => setItem8({ zBenefit: { ...item8.zBenefit, enabled } })}
          >
            <div className="max-w-sm">
              <TextField
                label="Z-Benefit Package Code"
                value={item8.zBenefit.code}
                onChange={(code) => setItem8({ zBenefit: { ...item8.zBenefit, code } })}
                issue={issue("item8.zBenefit.code")}
                reveal={showAllErrors}
              />
            </div>
          </Package>

          {/* 8.c */}
          <Package
            code="8.c"
            title="MCP Package"
            enabled={item8.mcp.enabled}
            onToggle={(enabled) => setItem8({ mcp: { ...item8.mcp, enabled } })}
          >
            <p className="mb-2 text-xs text-ink-soft">
              Enumerate four pre-natal check-up dates [{DATE_FORMAT_LABEL}].
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: MCP_VISIT_COUNT }, (_, i) => (
                <DateField
                  key={i}
                  label={`${i + 1}`}
                  value={item8.mcp.dates[i] ?? ""}
                  onChange={(d) => {
                    const dates = [...item8.mcp.dates];
                    dates[i] = d;
                    setItem8({ mcp: { ...item8.mcp, dates } });
                  }}
                  issue={issue(`item8.mcp.dates.${i}`)}
                  reveal={showAllErrors}
                />
              ))}
            </div>
            {showAllErrors && <Message issue={issue("item8.mcp")} />}
            <Message issue={issue("item8.mcp.order")} />
          </Package>

          {/* 8.d */}
          <Package
            code="8.d"
            title="TB DOTS Package"
            enabled={item8.tbDots.enabled}
            onToggle={(enabled) => setItem8({ tbDots: { ...item8.tbDots, enabled } })}
          >
            <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
              <legend className="sr-only">TB DOTS phase</legend>
              {(
                [
                  ["INTENSIVE", "Intensive Phase"],
                  ["MAINTENANCE", "Maintenance Phase"],
                ] as const
              ).map(([phase, label]) => (
                <label key={phase} className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="tb-dots-phase"
                    checked={item8.tbDots.phase === phase}
                    onChange={() => setItem8({ tbDots: { ...item8.tbDots, phase } })}
                    className="size-4 accent-green-deep"
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            {showAllErrors && <Message issue={issue("item8.tbDots.phase")} />}
          </Package>

          {/* 8.e */}
          <Package
            code="8.e"
            title="Animal Bite Package"
            enabled={ab.enabled}
            onToggle={(enabled) => setItem8({ animalBite: { ...ab, enabled } })}
          >
            <p className="mb-2 text-xs text-ink-soft">
              Dates [{DATE_FORMAT_LABEL}] when doses were given. ARV = Anti-Rabies Vaccine, RIG = Rabies
              Immunoglobulin.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  ["day0Arv", "Day 0 ARV"],
                  ["day3Arv", "Day 3 ARV"],
                  ["day7Arv", "Day 7 ARV"],
                  ["rig", "RIG"],
                ] as const
              ).map(([k, label]) => (
                <DateField
                  key={k}
                  label={label}
                  value={ab[k]}
                  onChange={(v) => setItem8({ animalBite: { ...ab, [k]: v } })}
                  issue={issue(`item8.animalBite.${k}`)}
                  reveal={showAllErrors}
                />
              ))}
            </div>
            <div className="mt-3 grid items-start gap-3 sm:grid-cols-[auto_1fr]">
              <Check
                checked={ab.othersEnabled}
                onChange={(othersEnabled) => setItem8({ animalBite: { ...ab, othersEnabled } })}
                className="pt-5"
              >
                Others (Specify)
              </Check>
              <TextField
                label="Specify"
                value={ab.othersSpecify}
                disabled={!ab.othersEnabled}
                onChange={(othersSpecify) => setItem8({ animalBite: { ...ab, othersSpecify } })}
                issue={issue("item8.animalBite.othersSpecify")}
                reveal={showAllErrors}
              />
            </div>
          </Package>

          {/* 8.f */}
          <Package
            code="8.f"
            title="Newborn Care Package"
            enabled={nb.enabled}
            onToggle={(enabled) => setItem8({ newborn: { ...nb, enabled } })}
          >
            <div className="space-y-4">
              <div className="rounded border border-rule p-2">
                <Check
                  checked={nb.essentialNewbornCare.enabled}
                  onChange={(enabled) =>
                    setItem8({
                      newborn: {
                        ...nb,
                        essentialNewbornCare: { ...nb.essentialNewbornCare, enabled },
                      },
                    })
                  }
                >
                  <span className="font-semibold">Essential Newborn Care</span>
                </Check>
                {nb.essentialNewbornCare.enabled && (
                  <div className="mt-2 ml-6">
                    <p className="mb-1 text-xs text-ink-soft">
                      Four time-bound interventions: immediate drying, early skin-to-skin contact, timely cord
                      clamping, non-separation of mother/baby.
                    </p>
                    <div className="mb-2 flex gap-2 text-xs">
                      {(
                        [
                          ["Select all", true],
                          ["Clear", false],
                        ] as const
                      ).map(([text, v]) => (
                        <button
                          key={text}
                          type="button"
                          onClick={() =>
                            setItem8({
                              newborn: {
                                ...nb,
                                essentialNewbornCare: {
                                  ...nb.essentialNewbornCare,
                                  items: Object.fromEntries(
                                    NEWBORN_CARE_ITEMS.map((i) => [i.key, v]),
                                  ) as typeof nb.essentialNewbornCare.items,
                                },
                              },
                            })
                          }
                          className="rounded border border-ink/40 px-2 py-0.5 text-ink hover:bg-ground"
                        >
                          {text}
                        </button>
                      ))}
                    </div>
                    <div className="grid gap-x-6 gap-y-1.5 md:grid-cols-2">
                      {NEWBORN_CARE_ITEMS.map(({ key, label }) => (
                        <Check
                          key={key}
                          checked={nb.essentialNewbornCare.items[key]}
                          onChange={(c) =>
                            setItem8({
                              newborn: {
                                ...nb,
                                essentialNewbornCare: {
                                  ...nb.essentialNewbornCare,
                                  items: { ...nb.essentialNewbornCare.items, [key]: c },
                                },
                              },
                            })
                          }
                        >
                          {label}
                        </Check>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <Check
                checked={nb.hearingScreening}
                onChange={(hearingScreening) => setItem8({ newborn: { ...nb, hearingScreening } })}
              >
                <span className="font-semibold">Newborn Hearing Screening Test</span>
              </Check>

              <div className="rounded border border-rule p-2">
                <Check
                  checked={nb.newbornScreening.enabled}
                  onChange={(enabled) =>
                    setItem8({
                      newborn: { ...nb, newbornScreening: { ...nb.newbornScreening, enabled } },
                    })
                  }
                >
                  <span className="font-semibold">Newborn Screening Test</span>
                </Check>
                {nb.newbornScreening.enabled && (
                  <div className="mt-2 ml-6 max-w-sm">
                    <TextField
                      label="Laboratory Number"
                      value={nb.newbornScreening.labNumber}
                      onChange={(labNumber) =>
                        setItem8({
                          newborn: { ...nb, newbornScreening: { ...nb.newbornScreening, labNumber } },
                        })
                      }
                      issue={issue("item8.newborn.labNumber")}
                      reveal={showAllErrors}
                    />
                    <p className="mt-1 text-xs italic text-ink-soft">
                      For Newborn Screening, please attach the NBS Filter Sticker on the printed form.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </Package>

          {/* 8.g */}
          <Package
            code="8.g"
            title="Outpatient HIV/AIDS Treatment Package"
            enabled={item8.hiv.enabled}
            onToggle={(enabled) => setItem8({ hiv: { ...item8.hiv, enabled } })}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="Laboratory Number"
                value={item8.hiv.laboratoryNumber}
                onChange={(laboratoryNumber) => setItem8({ hiv: { ...item8.hiv, laboratoryNumber } })}
              />
              <TextField
                label="Notes / code (placeholder for backend mapping)"
                value={item8.hiv.notes}
                onChange={(notes) => setItem8({ hiv: { ...item8.hiv, notes } })}
              />
            </div>
          </Package>
        </div>
      </section>

      {/* ============================ ITEM 9 ============================ */}
      <section className="panel" aria-label="Item 9 PhilHealth Benefits">
        <ItemHeading no="9" title="PhilHealth Benefits" hint="ICD-10 or RVS Code" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="a. First Case Rate"
            value={item9.firstCaseRate}
            onChange={(firstCaseRate) => onChange({ ...value, item9: { ...item9, firstCaseRate } })}
            issue={issue("item9.firstCaseRate")}
            reveal={showAllErrors}
            placeholder="e.g. J18.9"
          />
          <TextField
            label="2. Second Case Rate (optional)"
            value={item9.secondCaseRate}
            onChange={(secondCaseRate) => onChange({ ...value, item9: { ...item9, secondCaseRate } })}
            issue={issue("item9.secondCaseRate")}
            reveal={showAllErrors}
            placeholder="optional"
          />
        </div>
      </section>

      {/* ============================ ITEM 10 =========================== */}
      <section className="panel" aria-label="Item 10 Accredited Health Care Professionals">
        <ItemHeading
          no="10"
          title="Accredited Health Care Professional & Fees/Charges"
          hint="Send each doctor's entry individually for portal signing, or use Sign in person"
        />
        <div className="space-y-3">
          {item10.map((e, idx) => {
            const base = `item10.${e.id}`;
            const withCoPay = e.coPayMode === "WITH_COPAY";
            const status: ProfessionalSignStatus =
              e.signatureStatus ?? (e.signatureDataUrl || e.dateSigned ? "SIGNED" : "NOT_SENT");
            const isPortalSigned = status === "SIGNED" && e.signatureMethod === "PORTAL";
            const isPendingDoctor = status === "PENDING_SIGNATURE";
            const isCardLocked = disabled || isPendingDoctor || isPortalSigned;
            const isCardBusy = busyEntryId === e.id;

            const dirPro = findDirectoryProfessional(e.accreditationNo);
            const doctorUser = findDoctorUser(e.accreditationNo);
            const canSendToPortal =
              Boolean(onSendForApproval) &&
              dirPro?.status === "ACCREDITED" &&
              doctorUser !== null;

            const statusLabel =
              status === "SIGNED"
                ? e.signatureMethod === "PORTAL"
                  ? "Signed via Doctor Portal"
                  : e.signatureMethod === "IN_PERSON"
                    ? "Signed in person"
                    : PROFESSIONAL_STATUS_LABELS.SIGNED
                : PROFESSIONAL_STATUS_LABELS[status];

            return (
              <article key={e.id} className="rounded-md border border-ink/40 bg-paper">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-3 py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-ink">Professional #{idx + 1}</h3>
                    <span
                      className={`inline-block rounded-sm border px-2 py-0.5 text-xs font-semibold ${SIGN_STATUS_STYLES[status]}`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isPortalSigned && !disabled && (
                      <button
                        type="button"
                        onClick={() =>
                          setPf(e.id, {
                            signatureStatus: "NOT_SENT",
                            signatureMethod: null,
                            signatureDataUrl: "",
                            dateSigned: "",
                            signedByUserId: null,
                            signedAt: null,
                          })
                        }
                        className="rounded border border-ink/30 px-2 py-0.5 text-xs font-semibold text-ink hover:bg-ground"
                      >
                        Unlock to edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removePf(e.id)}
                      disabled={item10.length <= 1 || isCardLocked}
                      title={
                        isCardLocked
                          ? "Cancel the request or unlock this signed entry before removing"
                          : undefined
                      }
                      className="rounded px-2 py-0.5 text-xs font-semibold text-danger hover:bg-danger-wash disabled:cursor-not-allowed disabled:text-ink-soft disabled:hover:bg-transparent"
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {status === "REJECTED" && e.rejectionNote && (
                  <div
                    role="alert"
                    className="mx-3 mt-3 rounded border border-danger bg-danger-wash px-3 py-2 text-xs text-danger"
                  >
                    <strong>Doctor requested changes:</strong> “{e.rejectionNote}”
                  </div>
                )}

                <div className="grid gap-4 p-3 md:grid-cols-[1fr_1fr]">
                  <div className="space-y-3">
                    <div>
                      <TextField
                        label="Accreditation No."
                        value={e.accreditationNo}
                        disabled={isCardLocked}
                        onChange={(v) => {
                          const formatted = formatAccreditationNo(v);
                          const matched = findDirectoryProfessional(formatted);
                          setPf(e.id, {
                            accreditationNo: formatted,
                            ...(matched && !e.printedName.trim()
                              ? { printedName: formatDoctorPrintedName(matched.name) }
                              : {}),
                          });
                        }}
                        issue={issue(`${base}.accreditationNo`)}
                        reveal={showAllErrors}
                        inputMode="numeric"
                        maxLength={16}
                        placeholder="####-#########-#"
                      />
                      {dirPro && dirPro.status === "ACCREDITED" && doctorUser && (
                        <p className="mt-1 text-xs font-medium text-link">
                          ✓ Linked to Doctor account: <strong>{doctorUser.name}</strong> ({dirPro.specialty})
                        </p>
                      )}
                      {dirPro && dirPro.status !== "ACCREDITED" && (
                        <p className="mt-1 text-xs font-medium text-danger">
                          ⚠ {dirPro.name}’s accreditation is {dirPro.status.toLowerCase()} — cannot send for portal signing.
                        </p>
                      )}
                      {!dirPro && /^\d{4}-\d{9}-\d$/.test(e.accreditationNo) && (
                        <p className="mt-1 text-xs text-ink-soft">
                          Not matched to an accredited Doctor Portal account. Verify the number or use Sign in person.
                        </p>
                      )}
                    </div>

                    <PrintedNameAutocompleteField
                      listId={`doctor-autocomplete-${e.id}`}
                      value={e.printedName}
                      disabled={isCardLocked}
                      onChange={(printedName) => setPf(e.id, { printedName })}
                      onSelectDoctor={(accreditationNo, printedName) =>
                        setPf(e.id, {
                          accreditationNo,
                          printedName,
                          signatureStatus: "NOT_SENT",
                          signatureDataUrl: "",
                          dateSigned: "",
                          rejectionNote: null,
                        })
                      }
                    />

                    <div>
                      <span className="mb-1 block text-xs font-medium text-ink-soft">
                        Doctor Approval &amp; Signature
                      </span>

                      {status === "SIGNED" ? (
                        <div className="rounded border border-green bg-ground p-2.5">
                          <div className="flex flex-wrap items-center gap-3">
                            <div className="flex h-16 w-44 shrink-0 items-center justify-center overflow-hidden rounded border border-ink/30 bg-paper px-2">
                              {e.signatureDataUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={e.signatureDataUrl}
                                  alt={`Signature of ${e.printedName || "doctor"}`}
                                  className="h-full w-full object-contain"
                                />
                              ) : (
                                <span className="truncate text-sm italic font-semibold text-ink">
                                  {e.printedName || "Signed"}
                                </span>
                              )}
                            </div>
                            <div className="space-y-1 text-xs">
                              <p className="font-semibold text-ink">
                                {e.signatureMethod === "PORTAL"
                                  ? "Approved & signed in Doctor Portal"
                                  : "Signed in person"}
                              </p>
                              <p className="text-ink-soft">
                                Date signed: <strong>{e.dateSigned || "—"}</strong>
                              </p>
                              {!isPortalSigned && !disabled && (
                                <div className="flex gap-3 pt-0.5">
                                  <button
                                    type="button"
                                    onClick={() => setSigningId(e.id)}
                                    className="font-semibold text-link hover:underline"
                                  >
                                    Re-sign
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPf(e.id, {
                                        signatureDataUrl: "",
                                        dateSigned: "",
                                        signatureStatus: "NOT_SENT",
                                        signatureMethod: null,
                                      })
                                    }
                                    className="font-semibold text-danger hover:underline"
                                  >
                                    Clear signature
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ) : isPendingDoctor ? (
                        <div className="space-y-2 rounded border border-yellow-deep bg-notice-wash p-3 text-xs">
                          <p className="font-semibold text-ink">
                            Waiting for {doctorUser?.name ?? (e.printedName || "the doctor")} to review and sign in the Doctor Portal.
                          </p>
                          <p className="text-ink-soft">
                            The doctor may review the claim, adjust their printed name or co-pay details, and sign. You can still add another professional below.
                          </p>
                          <div className="flex flex-wrap gap-2 pt-1">
                            {canSendToPortal && onSendForApproval && (
                              <button
                                type="button"
                                disabled={disabled || isCardBusy}
                                onClick={() => onSendForApproval(e.id)}
                                className="rounded border border-ink/30 bg-paper px-2.5 py-1 text-xs font-semibold text-ink hover:bg-ground disabled:opacity-50"
                              >
                                {isCardBusy ? "Sending…" : "Resend request"}
                              </button>
                            )}
                            {onCancelApproval && (
                              <button
                                type="button"
                                disabled={disabled || isCardBusy}
                                onClick={() => onCancelApproval(e.id)}
                                className="rounded border border-danger/50 bg-paper px-2.5 py-1 text-xs font-semibold text-danger hover:bg-danger-wash disabled:opacity-50"
                              >
                                Cancel request
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2 rounded border border-dashed border-ink/30 bg-ground p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            {onSendForApproval && (
                              <button
                                type="button"
                                disabled={!canSendToPortal || disabled || isCardBusy}
                                onClick={() => onSendForApproval(e.id)}
                                className="btn btn-primary text-xs"
                              >
                                {isCardBusy
                                  ? "Sending…"
                                  : status === "REJECTED"
                                    ? "Resend for approval"
                                    : "Send for approval"}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={disabled || isCardBusy}
                              onClick={() => setSigningId(e.id)}
                              className="rounded border border-ink/40 bg-paper px-3 py-2 text-xs font-semibold text-ink hover:bg-ground disabled:opacity-50"
                            >
                              ✍ Sign in person
                            </button>
                          </div>
                          <p className="text-xs text-ink-soft">
                            {canSendToPortal
                              ? `Sends this CF2 to ${doctorUser!.name}’s Doctor Portal account for signing.`
                              : "Select an accredited doctor with an active portal account to enable Send for approval, or use Sign in person."}
                          </p>
                        </div>
                      )}
                    </div>

                    {e.signatureMethod === "IN_PERSON" && status === "SIGNED" && (
                      <div className="max-w-48">
                        <DateField
                          label="Date Signed"
                          value={e.dateSigned}
                          disabled={disabled}
                          onChange={(dateSigned) => setPf(e.id, { dateSigned })}
                          issue={issue(`${base}.dateSigned`)}
                          reveal={showAllErrors}
                        />
                      </div>
                    )}
                  </div>

                  <fieldset
                    disabled={isCardLocked}
                    className="space-y-2 rounded border border-rule bg-ground p-3 disabled:opacity-75"
                  >
                    <legend className="px-1 text-xs font-medium text-ink-soft">Details</legend>
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name={`copay-${e.id}`}
                        checked={e.coPayMode === "NO_COPAY"}
                        onChange={() => setPf(e.id, { coPayMode: "NO_COPAY", coPayAmount: "" })}
                        className="size-4 accent-green-deep"
                      />
                      No co-pay on top of PhilHealth Benefit
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name={`copay-${e.id}`}
                        checked={withCoPay}
                        onChange={() => setPf(e.id, { coPayMode: "WITH_COPAY" })}
                        className="size-4 accent-green-deep"
                      />
                      With co-pay on top of PhilHealth Benefit
                    </label>
                    <div className="max-w-48 pl-6">
                      <TextField
                        label="Co-pay amount (PHP)"
                        value={withCoPay ? e.coPayAmount : ""}
                        disabled={!withCoPay || isCardLocked}
                        upper={false}
                        prefix="₱"
                        inputMode="decimal"
                        placeholder="0.00"
                        onChange={(v) => setPf(e.id, { coPayAmount: sanitizeAmount(v) })}
                        issue={issue(`${base}.coPayAmount`)}
                        reveal={showAllErrors}
                      />
                    </div>
                    {showAllErrors && <Message issue={issue(`${base}.coPayMode`)} />}
                  </fieldset>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={disabled}
            onClick={addPf}
            className="rounded border border-ink/30 px-3 py-1.5 text-sm font-semibold text-link hover:bg-ground disabled:opacity-50"
          >
            + Add Professional
          </button>
          <div
            className="rounded-md border border-ink/40 bg-ground px-4 py-2 text-sm"
            aria-live="polite"
          >
            <span className="text-ink-soft">
              Total declared co-pay ({coPayCount} professional{coPayCount === 1 ? "" : "s"}):{" "}
            </span>
            <strong className="text-base text-ink">{formatPhp(coPayTotal)}</strong>
          </div>
        </div>
      </section>
      {signingId && (
        <SignatureDialog
          title={`In-Person Signature — Professional #${item10.findIndex((p) => p.id === signingId) + 1}`}
          onClose={() => setSigningId(null)}
          onSave={(signatureDataUrl) => {
            const current = item10.find((p) => p.id === signingId);
            setPf(signingId, {
              signatureDataUrl,
              dateSigned: current?.dateSigned || manilaDateMmDdYyyy(new Date().toISOString()),
              signatureStatus: "SIGNED",
              signatureMethod: "IN_PERSON",
              rejectionNote: null,
            });
            setSigningId(null);
          }}
        />
      )}
    </div>
  );
}

export default PartII_8_to_10_Encoder;
