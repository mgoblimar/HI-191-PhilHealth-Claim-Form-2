"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

export interface DetailField {
  label: string;
  value: ReactNode;
}

export interface PanelDefinition<T> {
  searchLabel: string;
  searchPlaceholder: string;
  noun: string;
  nounPlural?: string;
  columns: { header: string; cell: (row: T) => ReactNode; className?: string }[];
  rowKey: (row: T) => string;
  detail: (row: T) => { title: string; subtitle: string; fields: DetailField[] };
}

const PAGE_SIZE = 8;

function useDebounced<V>(value: V, delayMs: number): V {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

interface Outcome<T> {
  query: string;
  attempt: number;
  rows: T[];
  error: string | null;
}

/** Search box, table, pagination and the read-only detail drawer for one list. */
export function DirectoryPanel<T>({
  definition,
  fetchRows,
}: {
  definition: PanelDefinition<T>;
  fetchRows: (query?: string) => Promise<T[]>;
}) {
  const [input, setInput] = useState("");
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<T | null>(null);
  const [outcome, setOutcome] = useState<Outcome<T> | null>(null);
  const query = useDebounced(input.trim(), 300);

  useEffect(() => {
    let cancelled = false;
    fetchRows(query)
      .then((rows) => !cancelled && setOutcome({ query, attempt, rows, error: null }))
      .catch(
        (error: unknown) =>
          !cancelled &&
          setOutcome({
            query,
            attempt,
            rows: [],
            error: error instanceof Error ? error.message : "Something went wrong.",
          }),
      );
    return () => {
      cancelled = true;
    };
  }, [fetchRows, query, attempt]);

  const loading = !outcome || outcome.query !== query || outcome.attempt !== attempt;
  const rows = outcome?.rows ?? [];
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const visible = rows.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const columnCount = definition.columns.length;

  return (
    <section className="panel">
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 sm:max-w-md">
          <span className="text-sm font-medium">{definition.searchLabel}</span>
          <span className="relative mt-1 block">
            <input
              type="search"
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                setPage(0);
              }}
              placeholder={definition.searchPlaceholder}
              autoComplete="off"
              className="field pr-10"
            />
            {input && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setInput("");
                  setPage(0);
                }}
                className="absolute inset-y-0 right-0 px-3 text-lg text-ink-soft hover:text-ink"
              >
                ×
              </button>
            )}
          </span>
        </label>
        <p role="status" className="pb-2 text-sm text-ink-soft">
          {loading ? "Searching…" : `${rows.length} ${rows.length === 1 ? definition.noun : (definition.nounPlural ?? definition.noun + "s")}`}
        </p>
      </div>

      {!loading && outcome?.error ? (
        <div role="alert" className="rounded-md border border-danger/40 bg-danger-wash p-4">
          <p className="font-semibold text-danger">The directory could not be loaded.</p>
          <p className="mt-1 text-sm">{outcome.error}</p>
          <button type="button" className="btn btn-secondary mt-3" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                {definition.columns.map((column) => (
                  <th key={column.header} scope="col" className={column.className}>
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody aria-busy={loading}>
              {loading &&
                Array.from({ length: 5 }, (_, index) => (
                  <tr key={index} aria-hidden="true">
                    {definition.columns.map((column) => (
                      <td key={column.header}>
                        <span className="block h-4 animate-pulse rounded bg-rule" />
                      </td>
                    ))}
                  </tr>
                ))}
              {!loading &&
                visible.map((row) => (
                  <tr
                    key={definition.rowKey(row)}
                    tabIndex={0}
                    onClick={() => setSelected(row)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelected(row);
                      }
                    }}
                    className="cursor-pointer hover:bg-yellow/20 focus-visible:bg-yellow/20"
                  >
                    {definition.columns.map((column) => (
                      <td key={column.header} className={column.className}>
                        {column.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={columnCount} className="py-8 text-center text-ink-soft">
                    {query ? (
                      <>
                        No {definition.nounPlural ?? definition.noun + "s"} match “{query}”.{" "}
                        <button type="button" className="link" onClick={() => setInput("")}>
                          Clear search
                        </button>
                      </>
                    ) : (
                      `No ${definition.nounPlural ?? definition.noun + "s"} to show.`
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !outcome?.error && rows.length > PAGE_SIZE && (
        <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-3 text-sm">
          <button type="button" className="btn btn-secondary" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>
            Previous
          </button>
          <span>
            Page {currentPage + 1} of {pageCount}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={currentPage >= pageCount - 1}
            onClick={() => setPage(currentPage + 1)}
          >
            Next
          </button>
        </nav>
      )}

      {selected && <DetailDrawer detail={definition.detail(selected)} onClose={() => setSelected(null)} />}
    </section>
  );
}

function DetailDrawer({
  detail,
  onClose: onClosed,
}: {
  detail: { title: string; subtitle: string; fields: DetailField[] };
  onClose: () => void;
}) {
  const [closing, setClosing] = useState(false);

  const onClose = useCallback(() => {
    setClosing(true);
    window.setTimeout(onClosed, 250);
  }, [onClosed]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="no-print fixed inset-0 z-20 flex justify-end">
      <div className={`drawer-backdrop ${closing ? "is-closing" : ""} absolute inset-0 bg-ink/40`} onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="directory-detail-title"
        className={`drawer-panel ${closing ? "is-closing" : ""} relative flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-rule bg-paper shadow-xl`}
      >
        <header className="border-t-8 border-yellow p-5 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="directory-detail-title" className="text-xl font-extrabold break-words">
                {detail.title}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">{detail.subtitle}</p>
            </div>
            <button type="button" autoFocus className="btn btn-secondary shrink-0" onClick={onClose}>
              Close
            </button>
          </div>
        </header>
        <dl className="divide-y divide-rule border-t border-rule px-5">
          {detail.fields.map((field) => (
            <div key={field.label} className="py-3">
              <dt className="text-xs font-semibold tracking-wide text-ink-soft uppercase">{field.label}</dt>
              <dd className="mt-0.5 break-words">{field.value || "—"}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-auto border-t border-rule p-5 text-sm text-ink-soft">Read-only reference record.</p>
      </aside>
    </div>
  );
}
