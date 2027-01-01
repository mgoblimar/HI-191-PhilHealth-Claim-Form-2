"use client";

import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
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
}

/* ------------------------------------------------------------------ */
/* Small UI primitives                                                */
/* ------------------------------------------------------------------ */

const inputBase =
  "w-full rounded border px-2 py-1.5 text-sm font-mono tracking-wide text-slate-900 outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400";

function inputCls(state: "ok" | "error" | "warning") {
  if (state === "error") return `${inputBase} border-red-500 bg-red-50 focus:ring-red-300`;
  if (state === "warning") return `${inputBase} border-amber-400 bg-amber-50 focus:ring-amber-200`;
  return `${inputBase} border-slate-300 bg-white focus:ring-sky-300`;
}

function Message({ issue }: { issue?: ValidationIssue }) {
  if (!issue) return null;
  return (
    <p
      role={issue.severity === "error" ? "alert" : undefined}
      className={`mt-0.5 text-xs ${issue.severity === "error" ? "text-red-600" : "text-amber-700"}`}
    >
      {issue.message}
    </p>
  );
}

function FieldShell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-0.5 block text-xs font-medium text-slate-600">{label}</span>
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
          <span className="pointer-events-none absolute inset-y-0 left-2 flex items-center text-sm text-slate-500">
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
    <label className={`flex cursor-pointer items-center gap-2 text-sm text-slate-800 ${className}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 shrink-0 accent-sky-600"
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
      className={`rounded-lg border ${enabled ? "border-sky-400 bg-white shadow-sm" : "border-slate-200 bg-slate-50"}`}
    >
      <label className="flex cursor-pointer items-center gap-3 px-3 py-2">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => onToggle(e.target.checked)}
          className="size-4 accent-sky-600"
        />
        <span className="rounded bg-sky-100 px-1.5 py-0.5 text-xs font-bold text-sky-800">{code}</span>
        <span className="text-sm font-semibold text-slate-800">{title}</span>
      </label>
      {enabled && <div className="border-t border-slate-200 px-3 py-3">{children}</div>}
    </section>
  );
}

function ItemHeading({ no, title, hint }: { no: string; title: string; hint?: string }) {
  return (
    <header className="mb-3 flex flex-wrap items-baseline gap-2 border-b-2 border-slate-800 pb-1">
      <span className="rounded bg-slate-800 px-2 py-0.5 text-sm font-bold text-white">{no}</span>
      <h2 className="text-base font-bold text-slate-900">{title}</h2>
      {hint && <span className="text-xs text-slate-500">{hint}</span>}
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
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-xs ${
                bad ? "border-red-400 bg-red-50 text-red-700" : "border-slate-300 bg-slate-100 text-slate-800"
              }`}
            >
              {d}
              <button
                type="button"
                aria-label={`Remove session date ${d}`}
                onClick={() => onChange(dates.filter((_, idx) => idx !== i))}
                className="rounded px-0.5 text-slate-500 hover:bg-slate-300 hover:text-slate-900"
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
          className="w-36 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs outline-none focus:ring-2 focus:ring-sky-300"
        />
        <button
          type="button"
          onClick={commit}
          className="rounded border border-sky-600 px-2 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-50"
        >
          + Add
        </button>
      </div>
      {hint && <p className="mt-1 text-xs text-red-600">{hint}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                     */
/* ------------------------------------------------------------------ */

export function PartII_8_to_10_Encoder({
  value,
  onChange,
  showAllErrors = false,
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
    <div className="space-y-8">
      {/* ============================ ITEM 8 ============================ */}
      <section aria-label="Item 8 Special Considerations">
        <ItemHeading no="8" title="Special Considerations" hint="Enable only the packages that apply" />

        <div className="space-y-3">
          {/* 8.a */}
          <section className="rounded-lg border border-slate-300 bg-white">
            <div className="flex flex-wrap items-center gap-3 px-3 py-2">
              <span className="rounded bg-sky-100 px-1.5 py-0.5 text-xs font-bold text-sky-800">8.a</span>
              <span className="text-sm font-semibold text-slate-800">Repetitive Procedures</span>
              <span className="text-xs text-slate-500">
                Check and enumerate session dates [{DATE_FORMAT_LABEL}]. For chemotherapy, verify the
                applicable PhilHealth guidelines.
              </span>
            </div>
            <div className="grid gap-x-6 gap-y-2 border-t border-slate-200 px-3 py-3 md:grid-cols-2">
              {REPETITIVE_PROCEDURES.map(({ key, label }) => {
                const p = item8.repetitive[key];
                const setP = (next: typeof p) =>
                  setItem8({ repetitive: { ...item8.repetitive, [key]: next } });
                return (
                  <div key={key} className="rounded border border-transparent py-1">
                    <Check checked={p.checked} onChange={(c) => setP({ ...p, checked: c })}>
                      <span className="font-medium">{label}</span>
                      {p.checked && (
                        <span className="ml-2 text-xs text-slate-500">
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
                          <p className="mt-1 ml-6 text-xs text-amber-700">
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
            <p className="mb-2 text-xs text-slate-500">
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
                    className="size-4 accent-sky-600"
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
            <p className="mb-2 text-xs text-slate-500">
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
              <div className="rounded border border-slate-200 p-2">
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
                    <p className="mb-1 text-xs text-slate-500">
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
                          className="rounded border border-slate-300 px-2 py-0.5 text-slate-700 hover:bg-slate-100"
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

              <div className="rounded border border-slate-200 p-2">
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
                    <p className="mt-1 text-xs italic text-slate-500">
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
      <section aria-label="Item 9 PhilHealth Benefits">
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
      <section aria-label="Item 10 Accredited Health Care Professionals">
        <ItemHeading
          no="10"
          title="Accredited Health Care Professional & Fees/Charges"
          hint="Use additional CF2 if necessary"
        />
        <div className="space-y-3">
          {item10.map((e, idx) => {
            const base = `item10.${e.id}`;
            const withCoPay = e.coPayMode === "WITH_COPAY";
            return (
              <article key={e.id} className="rounded-lg border border-slate-300 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200 px-3 py-1.5">
                  <h3 className="text-sm font-semibold text-slate-800">Professional #{idx + 1}</h3>
                  <button
                    type="button"
                    onClick={() => removePf(e.id)}
                    disabled={item10.length <= 1}
                    className="rounded px-2 py-0.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
                  >
                    Remove
                  </button>
                </div>
                <div className="grid gap-4 p-3 md:grid-cols-[1fr_1fr]">
                  <div className="space-y-3">
                    <TextField
                      label="Accreditation No."
                      value={e.accreditationNo}
                      onChange={(v) => setPf(e.id, { accreditationNo: formatAccreditationNo(v) })}
                      issue={issue(`${base}.accreditationNo`)}
                      reveal={showAllErrors}
                      inputMode="numeric"
                      maxLength={16}
                      placeholder="####-#########-#"
                    />
                    <div>
                      <span className="mb-0.5 block text-xs font-medium text-slate-600">
                        Signature Over Printed Name
                      </span>
                      <div className="flex items-stretch gap-2">
                        <button
                          type="button"
                          onClick={() => setSigningId(e.id)}
                          aria-label={e.signatureDataUrl ? "Re-sign" : "Add signature"}
                          className={`flex h-16 w-40 shrink-0 items-center justify-center overflow-hidden rounded border-2 bg-white text-xs font-semibold ${
                            e.signatureDataUrl
                              ? "border-slate-300 hover:border-sky-400"
                              : "border-dashed border-sky-400 text-sky-700 hover:bg-sky-50"
                          }`}
                        >
                          {e.signatureDataUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={e.signatureDataUrl} alt="Signature" className="h-full w-full object-contain" />
                          ) : (
                            "✍ Click to sign"
                          )}
                        </button>
                        {e.signatureDataUrl && (
                          <div className="flex flex-col justify-center gap-1 text-xs">
                            <button
                              type="button"
                              onClick={() => setSigningId(e.id)}
                              className="font-semibold text-sky-700 hover:underline"
                            >
                              Re-sign
                            </button>
                            <button
                              type="button"
                              onClick={() => setPf(e.id, { signatureDataUrl: "" })}
                              className="font-semibold text-red-600 hover:underline"
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="mt-2">
                        <TextField
                          label="Printed Name"
                          value={e.printedName}
                          onChange={(printedName) => setPf(e.id, { printedName })}
                          placeholder="LAST NAME, FIRST NAME M.I., MD"
                        />
                      </div>
                    </div>
                    <div className="max-w-48">
                      <DateField
                        label="Date Signed"
                        value={e.dateSigned}
                        onChange={(dateSigned) => setPf(e.id, { dateSigned })}
                        issue={issue(`${base}.dateSigned`)}
                        reveal={showAllErrors}
                      />
                    </div>
                  </div>

                  <fieldset className="space-y-2 rounded border border-slate-200 bg-slate-50 p-3">
                    <legend className="px-1 text-xs font-medium text-slate-600">Details</legend>
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name={`copay-${e.id}`}
                        checked={e.coPayMode === "NO_COPAY"}
                        onChange={() => setPf(e.id, { coPayMode: "NO_COPAY", coPayAmount: "" })}
                        className="size-4 accent-sky-600"
                      />
                      No co-pay on top of PhilHealth Benefit
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name={`copay-${e.id}`}
                        checked={withCoPay}
                        onChange={() => setPf(e.id, { coPayMode: "WITH_COPAY" })}
                        className="size-4 accent-sky-600"
                      />
                      With co-pay on top of PhilHealth Benefit
                    </label>
                    <div className="max-w-48 pl-6">
                      <TextField
                        label="Co-pay amount (PHP)"
                        value={withCoPay ? e.coPayAmount : ""}
                        disabled={!withCoPay}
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
            onClick={addPf}
            className="rounded border border-sky-600 px-3 py-1.5 text-sm font-semibold text-sky-700 hover:bg-sky-50"
          >
            + Add Professional
          </button>
          <div
            className="rounded-lg border border-slate-300 bg-slate-100 px-4 py-2 text-sm"
            aria-live="polite"
          >
            <span className="text-slate-600">
              Total declared co-pay ({coPayCount} professional{coPayCount === 1 ? "" : "s"}):{" "}
            </span>
            <strong className="font-mono text-base text-slate-900">{formatPhp(coPayTotal)}</strong>
          </div>
        </div>
      </section>
      {signingId && (
        <SignatureDialog
          title={`Signature — Professional #${item10.findIndex((p) => p.id === signingId) + 1}`}
          onClose={() => setSigningId(null)}
          onSave={(signatureDataUrl) => {
            setPf(signingId, { signatureDataUrl });
            setSigningId(null);
          }}
        />
      )}
    </div>
  );
}

export default PartII_8_to_10_Encoder;
