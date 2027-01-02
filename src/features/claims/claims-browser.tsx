"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { removeClaim } from "@/app/actions/claims";
import { StatusBadge } from "@/components/ui";
import {
  CLAIMS_PAGE_SIZE,
  filterAndSortClaims,
  primaryClaimAction,
  type ClaimSortOrder,
  type EnrichedClaimRow,
} from "@/lib/domain/claims-list";
import { formatDate } from "@/lib/domain/format";
import { CLAIM_STATUSES, STATUS_LABELS } from "@/lib/domain/status";
import type { Claim, ClaimStatus } from "@/lib/domain/types";

interface ClaimsBrowserProps {
  rows: EnrichedClaimRow[];
  initialStatus?: ClaimStatus | "ALL";
  initialQuery?: string;
}

const SORT_OPTIONS: { value: ClaimSortOrder; label: string }[] = [
  { value: "NEWEST", label: "Newest first" },
  { value: "OLDEST", label: "Oldest first" },
  { value: "DISCHARGE_DESC", label: "Discharged (newest)" },
  { value: "DISCHARGE_ASC", label: "Discharged (oldest)" },
  { value: "PATIENT_ASC", label: "Patient name (A–Z)" },
];

export function ClaimsBrowser({
  rows,
  initialStatus = "ALL",
  initialQuery = "",
}: ClaimsBrowserProps) {
  const [query, setQuery] = useState(initialQuery);
  const [status, setStatus] = useState<ClaimStatus | "ALL">(initialStatus);
  const [sort, setSort] = useState<ClaimSortOrder>("NEWEST");
  const [page, setPage] = useState(0);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [, startTransition] = useTransition();

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: rows.length };
    for (const s of CLAIM_STATUSES) counts[s] = 0;
    for (const r of rows) counts[r.claim.status] = (counts[r.claim.status] ?? 0) + 1;
    return counts;
  }, [rows]);

  const filtered = useMemo(
    () => filterAndSortClaims(rows, { query, status, sort }),
    [rows, query, status, sort],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / CLAIMS_PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const startIndex = safePage * CLAIMS_PAGE_SIZE;
  const visible = filtered.slice(startIndex, startIndex + CLAIMS_PAGE_SIZE);
  const hasFilters = Boolean(query.trim() || status !== "ALL");

  function handleDelete(claim: Claim) {
    if (claim.status !== "DRAFT") return;
    if (!window.confirm(`Delete ${claim.seriesNo}? This cannot be undone.`)) return;
    setDeleteError(null);
    setDeletingId(claim.id);
    const formData = new FormData();
    formData.set("claimId", String(claim.id));
    startTransition(async () => {
      const result = await removeClaim(formData);
      setDeletingId(null);
      if (result.error) setDeleteError(result.error);
    });
  }

  function resetFilters() {
    setQuery("");
    setStatus("ALL");
    setPage(0);
  }

  return (
    <div className="space-y-4">
      {/* Status filter pills */}
      <div role="group" aria-label="Filter by claim status" className="flex flex-wrap gap-2">
        {(["ALL", ...CLAIM_STATUSES] as const).map((item) => {
          const active = status === item;
          const label = item === "ALL" ? "All claims" : STATUS_LABELS[item];
          return (
            <button
              key={item}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setStatus(item);
                setPage(0);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "border-green bg-yellow text-ink shadow-xs"
                  : "border-rule bg-paper text-ink hover:border-ink/40 hover:bg-ground"
              }`}
            >
              <span>{label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                  active ? "bg-ink/10 text-ink" : "bg-ground text-ink-soft"
                }`}
              >
                {statusCounts[item] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Sort toolbar */}
      <div className="panel space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-end gap-3">
            <label className="block min-w-60 flex-1 sm:max-w-md">
              <span className="mb-1 block text-xs font-semibold text-ink-soft">Search claims</span>
              <span className="relative block">
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Series no., patient name, or PIN"
                  autoComplete="off"
                  className="field pr-9"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setQuery("");
                      setPage(0);
                    }}
                    className="absolute inset-y-0 right-0 px-3 text-lg text-ink-soft hover:text-ink"
                  >
                    ×
                  </button>
                )}
              </span>
            </label>

            <label className="block min-w-48">
              <span className="mb-1 block text-xs font-semibold text-ink-soft">Sort by</span>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as ClaimSortOrder);
                  setPage(0);
                }}
                className="field"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            {hasFilters && (
              <button type="button" onClick={resetFilters} className="btn btn-secondary">
                Reset filters
              </button>
            )}
          </div>

          <p role="status" className="pb-2 text-sm text-ink-soft tabular-nums">
            {filtered.length === 0
              ? "0 claims"
              : `Showing ${startIndex + 1}–${Math.min(startIndex + CLAIMS_PAGE_SIZE, filtered.length)} of ${filtered.length} ${
                  filtered.length === 1 ? "claim" : "claims"
                }`}
          </p>
        </div>

        {deleteError && (
          <p role="alert" className="rounded-md border border-danger bg-danger-wash px-3 py-2 text-sm font-medium text-danger">
            {deleteError}
          </p>
        )}

        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Series no.</th>
                <th scope="col">Patient</th>
                <th scope="col">Discharged</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map(({ claim, patientName, patientPin }) => {
                const primary = primaryClaimAction(claim);
                const isDeleting = deletingId === claim.id;
                return (
                  <tr key={claim.id}>
                    <td className="whitespace-nowrap font-medium tabular-nums">{claim.seriesNo}</td>
                    <td>
                      <div className="font-medium">{patientName}</div>
                      <div className="text-xs text-ink-soft tabular-nums">{patientPin}</div>
                    </td>
                    <td className="whitespace-nowrap">{formatDate(claim.partII.dischargedAt)}</td>
                    <td>
                      <StatusBadge status={claim.status} />
                    </td>
                    <td className="whitespace-nowrap text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {primary && (
                          <Link
                            href={primary.href}
                            className={`btn min-h-8 px-3.5 py-1 text-xs ${
                              primary.label === "Continue" ? "btn-primary" : "btn-secondary"
                            }`}
                          >
                            {primary.label}
                          </Link>
                        )}
                        <RowActionsMenu
                          claim={claim}
                          isDeleting={isDeleting}
                          onDelete={() => handleDelete(claim)}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}

              {visible.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-ink-soft">
                    {rows.length === 0 ? (
                      "No claims yet. Start one with New claim."
                    ) : (
                      <>
                        No claims match your current search or filter.{" "}
                        <button type="button" onClick={resetFilters} className="link">
                          Clear filters
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {pageCount > 1 && (
          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, Math.min(p, pageCount - 1) - 1))}
            >
              Previous
            </button>
            <span className="text-sm text-ink-soft tabular-nums">
              Page {safePage + 1} of {pageCount}
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={safePage >= pageCount - 1}
              onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function RowActionsMenu({
  claim,
  isDeleting,
  onDelete,
}: {
  claim: Claim;
  isDeleting: boolean;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; openUpward: boolean } | null>(
    null,
  );
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const canDelete = claim.status === "DRAFT";

  function updatePosition() {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuWidth = 184;
    const estimatedMenuHeight = canDelete ? 96 : 124;
    const openUpward =
      window.innerHeight - rect.bottom < estimatedMenuHeight && rect.top > estimatedMenuHeight;
    const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
    const top = openUpward ? rect.top - 6 : rect.bottom + 6;
    setCoords({ top, left, openUpward });
  }

  function toggleMenu() {
    if (open) {
      setOpen(false);
      return;
    }
    updatePosition();
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !buttonRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onViewportChange = () => setOpen(false);

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onViewportChange, true);
    window.addEventListener("resize", onViewportChange);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onViewportChange, true);
      window.removeEventListener("resize", onViewportChange);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={`More actions for ${claim.seriesNo}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggleMenu}
        className="btn btn-secondary min-h-8 w-9 px-0 py-1"
      >
        <svg
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
          className="size-4 shrink-0"
        >
          <circle cx="4" cy="10" r="1.6" />
          <circle cx="10" cy="10" r="1.6" />
          <circle cx="16" cy="10" r="1.6" />
        </svg>
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Actions for ${claim.seriesNo}`}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: 184,
              transform: coords.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-50 overflow-hidden rounded-xl border border-rule bg-paper py-1 text-left text-sm shadow-xl"
          >
            <Link
              href={`/main/claims/${claim.id}`}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex w-full items-center px-3.5 py-2 font-medium text-ink transition-colors hover:bg-ground"
            >
              View
            </Link>
            <div className="my-1 border-t border-rule" />
            <button
              type="button"
              role="menuitem"
              disabled={!canDelete || isDeleting}
              title={canDelete ? undefined : "Only draft claims can be deleted"}
              onClick={() => {
                setOpen(false);
                onDelete();
              }}
              className="flex w-full flex-col items-start px-3.5 py-2 text-left font-medium text-danger transition-colors hover:bg-danger-wash disabled:cursor-not-allowed disabled:text-ink-soft disabled:hover:bg-transparent"
            >
              <span>{isDeleting ? "Deleting…" : "Delete"}</span>
              {!canDelete && (
                <span className="text-[11px] font-normal text-ink-soft">Draft claims only</span>
              )}
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
