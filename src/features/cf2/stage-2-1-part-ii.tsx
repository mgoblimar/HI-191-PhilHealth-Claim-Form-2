"use client";

import { useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { savePartII17Action } from "@/app/actions/claims";
import { Notice } from "@/components/ui";
import {
  ACCOMMODATION_OPTIONS,
  DISPOSITION_OPTIONS,
  LATERALITY_OPTIONS,
  MIN_DISCHARGE_DIAGNOSES,
  createEmptyDischargeDiagnosis,
  digitsOnly,
  formatHourOnBlur,
  formatMinuteOnBlur,
  indexToLowerAlpha,
  indexToRoman,
  validatePartII17Draft,
  type CF2PartII_1_to_7_Draft,
  type DateTimeDraft,
  type DischargeDiagnosisDraft,
  type RelatedProcedureDraft,
  type ValidationIssue,
} from "@/lib/cf2/part2-1-7";
import { partII17DraftFromPartII } from "@/lib/cf2/part2-1-7-mapping";
import { MEMBERS } from "@/lib/data/accounts";
import { formatTimestamp } from "@/lib/domain/format";
import { REPORTABLE_PARTS } from "@/lib/domain/status";
import type { Claim } from "@/lib/domain/types";

const inputBase =
  "w-full min-h-9 rounded border px-2.5 py-1.5 text-sm text-ink outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-ground disabled:text-ink-soft";

function inputCls(state: "ok" | "error" | "warning") {
  if (state === "error") return `${inputBase} border-danger bg-danger-wash focus:ring-danger/40`;
  if (state === "warning") return `${inputBase} border-yellow-deep bg-notice-wash focus:ring-yellow-deep`;
  return `${inputBase} border-ink/40 bg-paper focus:ring-green`;
}

function IssueText({ issue }: { issue?: ValidationIssue }) {
  if (!issue) return null;
  return (
    <p
      role={issue.severity === "error" ? "alert" : undefined}
      className={`mt-1 text-xs ${issue.severity === "error" ? "font-medium text-danger" : "text-ink-soft"}`}
    >
      {issue.message}
    </p>
  );
}

function ItemBanner({
  no,
  title,
  hint,
  flagged,
}: {
  no: string;
  title: string;
  hint?: string;
  flagged?: boolean;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="font-display text-base font-bold text-ink">
          {no}. {title}
        </h3>
        {hint && <span className="text-xs text-ink-soft">{hint}</span>}
      </div>
      {flagged && (
        <span className="rounded-sm border border-danger bg-danger-wash px-2 py-0.5 text-xs font-semibold text-danger">
          Problem reported
        </span>
      )}
    </div>
  );
}

function DateTimeInputs({
  label,
  value,
  onChange,
  disabled,
  dateIssue,
  timeIssue,
  periodIssue,
  reveal,
}: {
  label: string;
  value: DateTimeDraft;
  onChange: (next: DateTimeDraft) => void;
  disabled?: boolean;
  dateIssue?: ValidationIssue;
  timeIssue?: ValidationIssue;
  periodIssue?: ValidationIssue;
  reveal: boolean;
}) {
  const [touched, setTouched] = useState(false);
  const minuteRef = useRef<HTMLInputElement>(null);

  const visibleDate = dateIssue && (touched || reveal) ? dateIssue : undefined;
  const visibleTime = timeIssue && (touched || reveal) ? timeIssue : undefined;
  const visiblePeriod = periodIssue && (touched || reveal) ? periodIssue : undefined;

  return (
    <div className="space-y-1.5">
      <span className="block text-sm font-medium text-ink">{label}</span>
      <div className="flex flex-wrap items-start gap-3">
        <div>
          <input
            type="date"
            aria-label={`${label} date`}
            value={value.date}
            disabled={disabled}
            aria-invalid={visibleDate?.severity === "error" || undefined}
            onBlur={() => setTouched(true)}
            onChange={(e) => onChange({ ...value, date: e.target.value })}
            className={`${inputCls(visibleDate ? visibleDate.severity : "ok")} w-40 tabular-nums`}
          />
          <span className="mt-0.5 block text-[11px] text-ink-soft">date</span>
        </div>

        <div>
          <div className="flex items-center gap-1">
            <input
              type="text"
              aria-label={`${label} hour`}
              value={value.hour}
              disabled={disabled}
              inputMode="numeric"
              maxLength={2}
              placeholder="hh"
              autoComplete="off"
              aria-invalid={visibleTime?.severity === "error" || undefined}
              onBlur={() => {
                setTouched(true);
                const formatted = formatHourOnBlur(value.hour);
                if (formatted !== value.hour) onChange({ ...value, hour: formatted });
              }}
              onChange={(e) => {
                const hour = digitsOnly(e.target.value, 2);
                onChange({ ...value, hour });
                if (hour.length === 2) minuteRef.current?.focus();
              }}
              className={`${inputCls(visibleTime ? visibleTime.severity : "ok")} w-14 text-center tabular-nums`}
            />
            <span className="font-bold text-ink" aria-hidden="true">
              :
            </span>
            <input
              ref={minuteRef}
              type="text"
              aria-label={`${label} minute`}
              value={value.minute}
              disabled={disabled}
              inputMode="numeric"
              maxLength={2}
              placeholder="mm"
              autoComplete="off"
              aria-invalid={visibleTime?.severity === "error" || undefined}
              onBlur={() => {
                setTouched(true);
                const formatted = formatMinuteOnBlur(value.minute);
                if (formatted !== value.minute) onChange({ ...value, minute: formatted });
              }}
              onChange={(e) => onChange({ ...value, minute: digitsOnly(e.target.value, 2) })}
              className={`${inputCls(visibleTime ? visibleTime.severity : "ok")} w-14 text-center tabular-nums`}
            />
          </div>
          <span className="mt-0.5 block text-center text-[11px] text-ink-soft">hour : min</span>
        </div>

        <div
          role="radiogroup"
          aria-label={`${label} AM or PM`}
          className="flex items-center gap-2 pt-0.5"
        >
          {(["AM", "PM"] as const).map((period) => {
            const active = value.period === period;
            return (
              <label
                key={period}
                className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded border px-2.5 text-sm font-medium transition-colors ${
                  disabled
                    ? "cursor-not-allowed border-rule bg-ground text-ink-soft"
                    : active
                      ? "border-green-deep bg-green/20 text-ink"
                      : visiblePeriod
                        ? "border-danger bg-danger-wash text-ink"
                        : "border-ink/40 bg-paper text-ink hover:bg-ground"
                }`}
              >
                <input
                  type="radio"
                  name={`${label}-period`}
                  checked={active}
                  disabled={disabled}
                  onChange={() => {
                    setTouched(true);
                    onChange({ ...value, period });
                  }}
                  className="size-3.5 accent-green-deep"
                />
                {period}
              </label>
            );
          })}
        </div>
      </div>
      <IssueText issue={visibleDate} />
      <IssueText issue={visibleTime} />
      <IssueText issue={visiblePeriod} />
    </div>
  );
}

function TextInput({
  label,
  sublabel,
  value,
  onChange,
  disabled,
  upper = true,
  placeholder,
  maxLength,
  inputMode,
  issue,
  reveal,
}: {
  label: string;
  sublabel?: string;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  upper?: boolean;
  placeholder?: string;
  maxLength?: number;
  inputMode?: "text" | "numeric";
  issue?: ValidationIssue;
  reveal: boolean;
}) {
  const [touched, setTouched] = useState(false);
  const visible = issue && (touched || reveal) ? issue : undefined;
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-ink-soft">{label}</span>
      <input
        type="text"
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        maxLength={maxLength}
        inputMode={inputMode}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={visible?.severity === "error" || undefined}
        onBlur={() => setTouched(true)}
        onChange={(e) => onChange(upper ? e.target.value.toUpperCase() : e.target.value)}
        className={`${inputCls(visible ? visible.severity : "ok")} ${upper ? "uppercase" : ""}`}
      />
      {sublabel && <span className="mt-0.5 block text-[11px] text-ink-soft">{sublabel}</span>}
      <IssueText issue={visible} />
    </label>
  );
}

function DateInput({
  label,
  value,
  onChange,
  disabled,
  issue,
  reveal,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  issue?: ValidationIssue;
  reveal: boolean;
}) {
  const [touched, setTouched] = useState(false);
  const visible = issue && (touched || reveal) ? issue : undefined;
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-ink-soft">{label}</span>
      <input
        type="date"
        value={value}
        disabled={disabled}
        aria-invalid={visible?.severity === "error" || undefined}
        onBlur={() => setTouched(true)}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputCls(visible ? visible.severity : "ok")} tabular-nums`}
      />
      <IssueText issue={visible} />
    </label>
  );
}

function SectionFrame({
  flagged,
  children,
}: {
  flagged?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={`panel ${flagged ? "border-2 border-danger bg-danger-wash/20" : ""}`}
    >
      {children}
    </section>
  );
}

export function Stage21PartII({ claim }: { claim: Claim }) {
  const [lastSavedVersion, setLastSavedVersion] = useState<number | null>(null);
  return (
    <Editor
      key={`${claim.id}-${claim.version}`}
      claim={claim}
      initiallySaved={lastSavedVersion === claim.version}
      onSaved={(version) => setLastSavedVersion(version)}
    />
  );
}

function Editor({
  claim,
  initiallySaved,
  onSaved,
}: {
  claim: Claim;
  initiallySaved: boolean;
  onSaved: (version: number) => void;
}) {
  const member = MEMBERS.find((m) => m.id === claim.memberId);
  const [draft, setDraft] = useState<CF2PartII_1_to_7_Draft>(() =>
    partII17DraftFromPartII(claim.partII),
  );
  const [showAllErrors, setShowAllErrors] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(initiallySaved);
  const [isPending, startTransition] = useTransition();

  const issues = useMemo(() => validatePartII17Draft(draft), [draft]);
  const issueMap = useMemo(() => {
    const map = new Map<string, ValidationIssue>();
    for (const item of issues) {
      if (!map.has(item.path)) map.set(item.path, item);
    }
    return map;
  }, [issues]);
  const issue = (path: string) => issueMap.get(path);

  const correction = claim.correction;
  const flaggedParts = new Set(correction?.parts ?? []);
  const confinementFlagged = flaggedParts.has("CONFINEMENT");
  const diagnosesFlagged = flaggedParts.has("DIAGNOSES");
  const stage21Corrections = (correction?.parts ?? []).filter(
    (part) => REPORTABLE_PARTS[part].stage === "2-1",
  );

  function updateDraft(next: CF2PartII_1_to_7_Draft) {
    setDraft(next);
    setSaved(false);
    setError(null);
  }

  function updateDiagnosis(diagId: string, patch: Partial<DischargeDiagnosisDraft>) {
    updateDraft({
      ...draft,
      item7: draft.item7.map((d) => (d.id === diagId ? { ...d, ...patch } : d)),
    });
  }

  function updateProcedure(
    diagId: string,
    procId: string,
    patch: Partial<RelatedProcedureDraft>,
  ) {
    updateDraft({
      ...draft,
      item7: draft.item7.map((d) =>
        d.id === diagId
          ? {
              ...d,
              procedures: d.procedures.map((p) => (p.id === procId ? { ...p, ...patch } : p)),
            }
          : d,
      ),
    });
  }

  function addDiagnosis() {
    updateDraft({
      ...draft,
      item7: [...draft.item7, createEmptyDischargeDiagnosis(`diag-${draft.item7.length + 1}`)],
    });
  }

  function removeDiagnosis(diagId: string) {
    if (draft.item7.length <= MIN_DISCHARGE_DIAGNOSES) return;
    updateDraft({
      ...draft,
      item7: draft.item7.filter((d) => d.id !== diagId),
    });
  }

  function handleSave() {
    setError(null);
    setSaved(false);
    const blocking = issues.find((i) => i.severity === "error");
    if (blocking) {
      setShowAllErrors(true);
      setError(blocking.message);
      return;
    }

    if (
      claim.partIIIB !== null &&
      !window.confirm(
        "This claim was already signed by the patient. Saving changes to Part II will clear their signature and return the claim to Draft. Continue?",
      )
    ) {
      return;
    }

    const formData = new FormData();
    formData.set("claimId", String(claim.id));
    formData.set("version", String(claim.version));
    formData.set("draft", JSON.stringify(draft));

    startTransition(async () => {
      const result = await savePartII17Action(formData);
      if (result.error) {
        setError(result.error);
      } else {
        setSaved(true);
        onSaved(claim.version + 1);
      }
    });
  }

  const referredYes = draft.item2.referred === "YES";
  const expiredSelected = draft.item4.disposition === "EXPIRED";
  const transferredSelected = draft.item4.disposition === "TRANSFERRED";

  return (
    <div className="space-y-5">
      <div className="rounded-md bg-ink px-4 py-2.5 text-paper">
        <h2 className="font-display text-base font-extrabold tracking-wide uppercase">
          Part II - Patient Confinement Information
        </h2>
      </div>

      {correction && stage21Corrections.length > 0 && (
        <Notice tone="danger">
          <p className="text-sm font-bold text-danger">
            Patient reported a problem in{" "}
            {stage21Corrections.map((p) => REPORTABLE_PARTS[p].label).join(" and ")}
          </p>
          {correction.note && <p className="mt-1 text-sm text-ink">{correction.note}</p>}
          <p className="mt-1 text-xs text-ink-soft">
            Reported {formatTimestamp(correction.reportedAt)}
          </p>
        </Notice>
      )}

      {claim.partIIIB !== null && (
        <Notice>
          <p className="text-sm">
            This claim is already signed by the patient. Saving changes to Part II will clear the
            patient’s signature and return the claim to Draft.
          </p>
        </Notice>
      )}

      {/* ============================ ITEM 1 ============================ */}
      <SectionFrame>
        <ItemBanner
          no="1"
          title="Name of Patient"
          hint={`From selected patient record (PIN: ${claim.memberId})`}
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">Last Name</span>
            <input
              type="text"
              value={member?.lastName ?? ""}
              readOnly
              disabled
              className={`${inputCls("ok")} uppercase`}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">First Name</span>
            <input
              type="text"
              value={member?.firstName ?? ""}
              readOnly
              disabled
              className={`${inputCls("ok")} uppercase`}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">
              Name Extension (JR/SR/III)
            </span>
            <input
              type="text"
              value={member?.extension ?? ""}
              readOnly
              disabled
              className={`${inputCls("ok")} uppercase`}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-soft">
              Middle Name
            </span>
            <input
              type="text"
              value={member?.middleName ?? ""}
              readOnly
              disabled
              className={`${inputCls("ok")} uppercase`}
            />
          </label>
        </div>
      </SectionFrame>

      {/* ============================ ITEM 2 ============================ */}
      <SectionFrame>
        <ItemBanner no="2" title="Was patient referred by another Health Care Institution (HCI)?" />
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3" role="radiogroup" aria-label="Referred by another HCI">
            {(["NO", "YES"] as const).map((choice) => {
              const checked = draft.item2.referred === choice;
              return (
                <label
                  key={choice}
                  className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded border px-3 text-sm font-semibold transition-colors ${
                    checked
                      ? "border-green-deep bg-green/20 text-ink"
                      : showAllErrors && issue("item2.referred")
                        ? "border-danger bg-danger-wash text-ink"
                        : "border-ink/40 bg-paper text-ink hover:bg-ground"
                  }`}
                >
                  <input
                    type="radio"
                    name="referred-by-hci"
                    checked={checked}
                    onChange={() =>
                      updateDraft({
                        ...draft,
                        item2: { ...draft.item2, referred: choice },
                      })
                    }
                    className="size-4 accent-green-deep"
                  />
                  {choice}
                </label>
              );
            })}
          </div>
          {showAllErrors && <IssueText issue={issue("item2.referred")} />}

          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-4">
              <TextInput
                label="Name of referring Health Care Institution"
                value={draft.item2.name}
                disabled={!referredYes}
                onChange={(name) =>
                  updateDraft({ ...draft, item2: { ...draft.item2, name } })
                }
                issue={referredYes ? issue("item2.name") : undefined}
                reveal={showAllErrors}
              />
            </div>
            <div className="md:col-span-3">
              <TextInput
                label="Building Number and Street Name"
                value={draft.item2.street}
                disabled={!referredYes}
                onChange={(street) =>
                  updateDraft({ ...draft, item2: { ...draft.item2, street } })
                }
                reveal={showAllErrors}
              />
            </div>
            <div className="md:col-span-2">
              <TextInput
                label="City/Municipality"
                value={draft.item2.city}
                disabled={!referredYes}
                onChange={(city) =>
                  updateDraft({ ...draft, item2: { ...draft.item2, city } })
                }
                reveal={showAllErrors}
              />
            </div>
            <div className="md:col-span-2">
              <TextInput
                label="Province"
                value={draft.item2.province}
                disabled={!referredYes}
                onChange={(province) =>
                  updateDraft({ ...draft, item2: { ...draft.item2, province } })
                }
                reveal={showAllErrors}
              />
            </div>
            <div className="md:col-span-1">
              <TextInput
                label="Zip code"
                value={draft.item2.zipCode}
                disabled={!referredYes}
                upper={false}
                inputMode="numeric"
                maxLength={10}
                onChange={(zipCode) =>
                  updateDraft({
                    ...draft,
                    item2: { ...draft.item2, zipCode: digitsOnly(zipCode, 10) },
                  })
                }
                issue={referredYes ? issue("item2.zipCode") : undefined}
                reveal={showAllErrors}
              />
            </div>
          </div>
        </div>
      </SectionFrame>

      {/* ============================ ITEM 3 ============================ */}
      <SectionFrame flagged={confinementFlagged}>
        <ItemBanner no="3" title="Confinement Period" flagged={confinementFlagged} />
        <div className="grid gap-5 lg:grid-cols-2">
          <DateTimeInputs
            label="Date Admitted & Time Admitted"
            value={draft.item3.admitted}
            onChange={(admitted) =>
              updateDraft({ ...draft, item3: { ...draft.item3, admitted } })
            }
            dateIssue={issue("item3.admitted.date")}
            timeIssue={issue("item3.admitted.time")}
            periodIssue={issue("item3.admitted.period")}
            reveal={showAllErrors}
          />
          <DateTimeInputs
            label="Date Discharge & Time Discharge"
            value={draft.item3.discharged}
            onChange={(discharged) =>
              updateDraft({ ...draft, item3: { ...draft.item3, discharged } })
            }
            dateIssue={issue("item3.discharged.date")}
            timeIssue={issue("item3.discharged.time")}
            periodIssue={issue("item3.discharged.period")}
            reveal={showAllErrors}
          />
        </div>
      </SectionFrame>

      {/* ============================ ITEM 4 ============================ */}
      <SectionFrame>
        <ItemBanner no="4" title="Patient Disposition" hint="(select only 1)" />
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-4">
            {DISPOSITION_OPTIONS.slice(0, 4).map((opt) => {
              const checked = draft.item4.disposition === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`flex min-h-9 cursor-pointer items-center gap-2.5 rounded border px-3 py-1.5 text-sm transition-colors ${
                    checked
                      ? "border-green-deep bg-green/20 font-semibold text-ink"
                      : "border-ink/30 bg-paper text-ink hover:bg-ground"
                  }`}
                >
                  <input
                    type="radio"
                    name="patient-disposition"
                    checked={checked}
                    onChange={() =>
                      updateDraft({
                        ...draft,
                        item4: { ...draft.item4, disposition: opt.value },
                      })
                    }
                    className="size-4 shrink-0 accent-green-deep"
                  />
                  <span>
                    {opt.label}
                  </span>
                </label>
              );
            })}
          </div>

          <div className="space-y-4 lg:col-span-8">
            <div className="rounded border border-rule bg-ground/50 p-3">
              <label className="mb-2 flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                <input
                  type="radio"
                  name="patient-disposition"
                  checked={expiredSelected}
                  onChange={() =>
                    updateDraft({
                      ...draft,
                      item4: { ...draft.item4, disposition: "EXPIRED" },
                    })
                  }
                  className="size-4 accent-green-deep"
                />
                <span className={expiredSelected ? "font-semibold text-ink" : ""}>
                  Expired
                </span>
              </label>
              <div className="pl-6">
                <DateTimeInputs
                  label="Date & Time Expired"
                  value={draft.item4.expired}
                  disabled={!expiredSelected}
                  onChange={(expired) =>
                    updateDraft({ ...draft, item4: { ...draft.item4, expired } })
                  }
                  dateIssue={expiredSelected ? issue("item4.expired.date") : undefined}
                  timeIssue={expiredSelected ? issue("item4.expired.time") : undefined}
                  periodIssue={expiredSelected ? issue("item4.expired.period") : undefined}
                  reveal={showAllErrors}
                />
              </div>
            </div>

            <div className="rounded border border-rule bg-ground/50 p-3">
              <label className="mb-2 flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                <input
                  type="radio"
                  name="patient-disposition"
                  checked={transferredSelected}
                  onChange={() =>
                    updateDraft({
                      ...draft,
                      item4: { ...draft.item4, disposition: "TRANSFERRED" },
                    })
                  }
                  className="size-4 accent-green-deep"
                />
                <span className={transferredSelected ? "font-semibold text-ink" : ""}>
                  Transferred/Referred
                </span>
              </label>
              <div className="space-y-3 pl-6">
                <TextInput
                  label="Name of Referral Health Care Institution"
                  value={draft.item4.transfer.name}
                  disabled={!transferredSelected}
                  onChange={(name) =>
                    updateDraft({
                      ...draft,
                      item4: {
                        ...draft.item4,
                        transfer: { ...draft.item4.transfer, name },
                      },
                    })
                  }
                  issue={transferredSelected ? issue("item4.transfer.name") : undefined}
                  reveal={showAllErrors}
                />
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <TextInput
                      label="Building Number and Street Name"
                      value={draft.item4.transfer.street}
                      disabled={!transferredSelected}
                      onChange={(street) =>
                        updateDraft({
                          ...draft,
                          item4: {
                            ...draft.item4,
                            transfer: { ...draft.item4.transfer, street },
                          },
                        })
                      }
                      reveal={showAllErrors}
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <TextInput
                      label="City/Municipality"
                      value={draft.item4.transfer.city}
                      disabled={!transferredSelected}
                      onChange={(city) =>
                        updateDraft({
                          ...draft,
                          item4: {
                            ...draft.item4,
                            transfer: { ...draft.item4.transfer, city },
                          },
                        })
                      }
                      reveal={showAllErrors}
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <TextInput
                      label="Province"
                      value={draft.item4.transfer.province}
                      disabled={!transferredSelected}
                      onChange={(province) =>
                        updateDraft({
                          ...draft,
                          item4: {
                            ...draft.item4,
                            transfer: { ...draft.item4.transfer, province },
                          },
                        })
                      }
                      reveal={showAllErrors}
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <TextInput
                      label="Zip code"
                      value={draft.item4.transfer.zipCode}
                      disabled={!transferredSelected}
                      upper={false}
                      inputMode="numeric"
                      maxLength={10}
                      onChange={(zipCode) =>
                        updateDraft({
                          ...draft,
                          item4: {
                            ...draft.item4,
                            transfer: {
                              ...draft.item4.transfer,
                              zipCode: digitsOnly(zipCode, 10),
                            },
                          },
                        })
                      }
                      issue={transferredSelected ? issue("item4.transfer.zipCode") : undefined}
                      reveal={showAllErrors}
                    />
                  </div>
                </div>
                <TextInput
                  label="Reason/s for referral/transfer:"
                  value={draft.item4.transfer.reason}
                  disabled={!transferredSelected}
                  upper={false}
                  onChange={(reason) =>
                    updateDraft({
                      ...draft,
                      item4: {
                        ...draft.item4,
                        transfer: { ...draft.item4.transfer, reason },
                      },
                    })
                  }
                  issue={transferredSelected ? issue("item4.transfer.reason") : undefined}
                  reveal={showAllErrors}
                />
              </div>
            </div>
          </div>
        </div>
        {showAllErrors && <IssueText issue={issue("item4.disposition")} />}
      </SectionFrame>

      {/* ============================ ITEM 5 ============================ */}
      <SectionFrame>
        <ItemBanner no="5" title="Type of Accommodation" />
        <div
          className="flex flex-wrap gap-3"
          role="radiogroup"
          aria-label="Type of Accommodation"
        >
          {ACCOMMODATION_OPTIONS.map((opt) => {
            const checked = draft.item5.accommodation === opt.value;
            return (
              <label
                key={opt.value}
                className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded border px-3 py-1.5 text-sm transition-colors ${
                  checked
                    ? "border-green-deep bg-green/20 font-semibold text-ink"
                    : showAllErrors && issue("item5.accommodation")
                      ? "border-danger bg-danger-wash text-ink"
                      : "border-ink/40 bg-paper text-ink hover:bg-ground"
                }`}
              >
                <input
                  type="radio"
                  name="accommodation-type"
                  checked={checked}
                  onChange={() =>
                    updateDraft({ ...draft, item5: { accommodation: opt.value } })
                  }
                  className="size-4 accent-green-deep"
                />
                {opt.label}
              </label>
            );
          })}
        </div>
        {showAllErrors && <IssueText issue={issue("item5.accommodation")} />}
      </SectionFrame>

      {/* ============================ ITEM 6 ============================ */}
      <SectionFrame flagged={diagnosesFlagged}>
        <ItemBanner no="6" title="Admission Diagnosis/es" flagged={diagnosesFlagged} />
        <label className="block">
          <span className="sr-only">Admission Diagnosis/es</span>
          <textarea
            rows={2}
            value={draft.item6.admissionDiagnosis}
            placeholder="Enter admission diagnosis/es"
            aria-invalid={
              (showAllErrors && issue("item6.admissionDiagnosis")?.severity === "error") || undefined
            }
            onChange={(e) =>
              updateDraft({
                ...draft,
                item6: { admissionDiagnosis: e.target.value },
              })
            }
            className={inputCls(
              showAllErrors && issue("item6.admissionDiagnosis")
                ? issue("item6.admissionDiagnosis")!.severity
                : "ok",
            )}
          />
        </label>
        {showAllErrors && <IssueText issue={issue("item6.admissionDiagnosis")} />}
      </SectionFrame>

      {/* ============================ ITEM 7 ============================ */}
      <SectionFrame flagged={diagnosesFlagged}>
        <ItemBanner
          no="7"
          title="Discharge Diagnosis/es"
          hint="(Use additional CF2 if necessary)"
          flagged={diagnosesFlagged}
        />

        {showAllErrors && <IssueText issue={issue("item7")} />}

        <div className="mt-2 space-y-4">
          {draft.item7.map((diag, diagIdx) => {
            const diagLetter = indexToLowerAlpha(diagIdx);
            const descIssue = issue(`item7.${diag.id}.description`);
            const icdIssue = issue(`item7.${diag.id}.icd10`);
            const canRemove = draft.item7.length > MIN_DISCHARGE_DIAGNOSES && diagIdx >= MIN_DISCHARGE_DIAGNOSES;

            return (
              <div
                key={diag.id}
                className="rounded-md border border-ink/30 bg-ground/40 p-3"
              >
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <span className="rounded bg-green/25 px-2 py-0.5 text-s font-bold text-ink">
                    Diagnosis {diagLetter}.
                  </span>
                  {canRemove && (
                    <button
                      type="button"
                      onClick={() => removeDiagnosis(diag.id)}
                      className="text-s font-semibold text-danger hover:underline"
                    >
                      Remove diagnosis {diagLetter}.
                    </button>
                  )}
                </div>

                <div className="grid gap-3 lg:grid-cols-12">
                  <div className="lg:col-span-4">
                    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
                      <div className="sm:col-span-2 lg:col-span-1">
                        <TextInput
                          label={`${diagLetter}. Diagnosis`}
                          value={diag.description}
                          upper={false}
                          placeholder="e.g. Pneumonia, unspecified organism"
                          onChange={(description) =>
                            updateDiagnosis(diag.id, { description })
                          }
                          issue={descIssue}
                          reveal={showAllErrors}
                        />
                      </div>
                      <div>
                        <TextInput
                          label="ICD-10 Code/s"
                          value={diag.icd10}
                          placeholder="e.g. J18.9"
                          onChange={(icd10) => updateDiagnosis(diag.id, { icd10 })}
                          issue={icdIssue}
                          reveal={showAllErrors}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-8">
                    <div className="space-y-2.5">
                      {diag.procedures.map((proc, procIdx) => {
                        const roman = indexToRoman(procIdx);
                        const procNameIssue = issue(
                          `item7.${diag.id}.procedures.${proc.id}.procedure`,
                        );
                        const procDateIssue = issue(
                          `item7.${diag.id}.procedures.${proc.id}.dateOfProcedure`,
                        );
                        return (
                          <div
                            key={proc.id}
                            className="grid items-start gap-2 rounded border border-rule bg-paper p-2.5 md:grid-cols-12"
                          >
                            <div className="md:col-span-4">
                              <TextInput
                                label={`${roman}. Related Procedure/s (if there's any)`}
                                value={proc.procedure}
                                upper={false}
                                onChange={(procedure) =>
                                  updateProcedure(diag.id, proc.id, { procedure })
                                }
                                issue={procNameIssue}
                                reveal={showAllErrors}
                              />
                            </div>
                            <div className="md:col-span-2">
                              <TextInput
                                label="RVS Code"
                                value={proc.rvsCode}
                                placeholder="e.g. 47562"
                                onChange={(rvsCode) =>
                                  updateProcedure(diag.id, proc.id, { rvsCode })
                                }
                                reveal={showAllErrors}
                              />
                            </div>
                            <div className="md:col-span-3">
                              <DateInput
                                label="Date of Procedure"
                                value={proc.dateOfProcedure}
                                onChange={(dateOfProcedure) =>
                                  updateProcedure(diag.id, proc.id, { dateOfProcedure })
                                }
                                issue={procDateIssue}
                                reveal={showAllErrors}
                              />
                            </div>
                            <div className="md:col-span-3">
                              <span className="mb-1 block text-xs font-medium text-ink-soft">
                                Laterality (check applicable box)
                              </span>
                              <div className="flex min-h-9 flex-wrap items-center gap-2">
                                {LATERALITY_OPTIONS.map((lat) => {
                                  const checked = proc.laterality === lat.value;
                                  return (
                                    <label
                                      key={lat.value}
                                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-ink"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() =>
                                          updateProcedure(diag.id, proc.id, {
                                            laterality: checked ? null : lat.value,
                                          })
                                        }
                                        className="size-3.5 accent-green-deep"
                                      />
                                      {lat.label}
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3">
          <button
            type="button"
            onClick={addDiagnosis}
            className="rounded border border-ink/30 px-3 py-1.5 text-sm font-semibold text-link hover:bg-ground"
          >
            + Add discharge diagnosis
          </button>
        </div>
      </SectionFrame>

      {/* ============================ ACTIONS ============================ */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn-primary"
          disabled={isPending}
          onClick={handleSave}
        >
          {isPending ? "Saving…" : "Save items 1 to 7"}
        </button>
        {saved && <span className="text-sm font-medium text-link">Saved.</span>}
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
