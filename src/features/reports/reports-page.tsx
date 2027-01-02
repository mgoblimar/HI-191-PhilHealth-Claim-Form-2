import { PrintButton } from "@/components/print-button";
import { PageHeader } from "@/components/ui";
import { FACILITIES } from "@/lib/data/accounts";
import { listClaims } from "@/lib/data/claims";
import { manilaDate, peso } from "@/lib/domain/format";
import {
  chargesBy,
  claimMonth,
  claimsByMonth,
  countPackages,
  filingDeadlines,
  filterClaims,
  PACKAGE_LABELS,
  summarize,
  topDiagnoses,
  turnaround,
  type ReportFilters,
} from "@/lib/domain/reports";
import { CLAIM_STATUSES, STATUS_LABELS } from "@/lib/domain/status";
import type { SpecialPackage, User } from "@/lib/domain/types";
import { ChartCard, ColumnChart, RankedBars, type Series } from "./charts";
import { DeadlinesTable } from "./deadlines-table";
import { readFilters, toQuery } from "./filters";

// Chart colors follow a color-blind-safe order, so they are not the status badge colors.
const STATUS_COLORS = ["bg-series-1", "bg-series-2", "bg-series-3", "bg-series-4", "bg-series-5", "bg-series-6"];
const STATUS_SERIES: Series[] = CLAIM_STATUSES.map((status, index) => ({
  key: status,
  label: STATUS_LABELS[status],
  color: STATUS_COLORS[index],
}));
const CHARGE_SERIES: Series[] = [
  { key: "actual", label: "Actual charges", color: "bg-series-1" },
  { key: "benefit", label: "PhilHealth benefit", color: "bg-series-2" },
  { key: "coPay", label: "Co-pay", color: "bg-series-3" },
];

function monthLabel(month: string): string {
  return new Intl.DateTimeFormat("en-PH", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
}

const days = (value: number | null) => (value === null ? "—" : `${value.toFixed(1)} days`);

export function ReportsPage({
  user,
  query,
}: {
  user: User;
  query: Record<string, string | string[] | undefined>;
}) {
  const isClerk = user.role === "CLERK";
  const filters = readFilters(query, user);
  const all = listClaims(user);
  const claims = filterClaims(all, filters);
  const summary = summarize(claims);
  const packages = countPackages(claims);
  const waits = turnaround(claims);
  // A late claim must not disappear because of a date or status filter.
  const openClaims = all.filter((c) => !filters.facilityId || c.facilityId === filters.facilityId);
  const deadlines = filingDeadlines(openClaims, manilaDate(new Date().toISOString()));

  const charges = isClerk
    ? chargesBy(claims, (claim) => claimMonth(claim, filters.basis))
    : chargesBy(claims, (claim) => claim.facilityId);
  const chargeLabel = (key: string) =>
    isClerk ? monthLabel(key) : (FACILITIES.find((f) => f.id === key)?.name ?? key);

  return (
    <>
      <PageHeader
        title="Reports and Analytics"
        intro={
          isClerk
            ? FACILITIES.find((f) => f.id === user.facilityId)?.name
            : "All facilities. Patient names are not shown."
        }
        actions={
          <>
            <a className="btn btn-secondary" href={`/api/reports/claims?${toQuery(filters)}`} download>
              Export CSV
            </a>
            <PrintButton label="Print or save as PDF" />
          </>
        }
      />
      <FilterBar key={toQuery(filters)} filters={filters} isClerk={isClerk} />

      <div className="space-y-5">
        <section aria-label="Summary" className="panel">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
            <Tile label="Total claims" value={String(summary.total)} />
            <Tile label="Total actual charges" value={peso(summary.actual)} />
            <Tile label="PhilHealth benefit used" value={peso(summary.benefit)} />
            <Tile label="Total patient co-pay" value={peso(summary.coPay)} />
          </dl>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-rule pt-4 sm:grid-cols-3 md:grid-cols-4">
            {CLAIM_STATUSES.map((status) => (
              <SmallTile key={status} label={STATUS_LABELS[status]} value={String(summary.counts[status])} />
            ))}
            <SmallTile label="Average length of stay" value={days(summary.averageStay)} />
          </dl>
        </section>

        <DeadlinesTable deadlines={deadlines} isClerk={isClerk} />

        <div className="grid items-start gap-5 xl:grid-cols-2">
          <ColumnChart
            title="Claims per month by status"
            stacked
            series={STATUS_SERIES}
            groups={claimsByMonth(claims, filters.basis).map(({ month, counts }) => ({
              key: month,
              label: monthLabel(month),
              values: counts,
            }))}
            format={String}
          />
          <ColumnChart
            title={`Charges, benefit and co-pay per ${isClerk ? "month" : "facility"}`}
            series={CHARGE_SERIES}
            groups={charges.map(({ key, actual, benefit, coPay }) => ({
              key,
              label: chargeLabel(key),
              values: { actual, benefit, coPay },
            }))}
            format={peso}
          />
          <RankedBars
            title="Top 10 discharge diagnoses"
            items={topDiagnoses(claims).map(({ icd10, description, count }) => ({
              key: icd10 || description,
              label: description || icd10,
              count,
            }))}
          />
          <div className="space-y-5">
            <ChartCard title="Turnaround">
              <dl className="grid grid-cols-2 gap-6">
                <Tile label="Discharge to submission" value={days(waits.toSubmission)} />
                <Tile label="Waiting for the patient’s signature" value={days(waits.toSignature)} />
              </dl>
            </ChartCard>
            <ChartCard title="Special considerations">
              <dl className="divide-y divide-rule border-y border-rule">
                {(Object.entries(PACKAGE_LABELS) as [SpecialPackage, string][]).map(([key, label]) => (
                  <div key={key} className="flex justify-between py-1.5">
                    <dt>{label}</dt>
                    <dd className="font-semibold tabular-nums">{packages[key]}</dd>
                  </div>
                ))}
              </dl>
            </ChartCard>
          </div>
        </div>
      </div>
    </>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className="text-2xl font-semibold">{value}</dd>
    </div>
  );
}

function SmallTile({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function FilterBar({ filters, isClerk }: { filters: ReportFilters; isClerk: boolean }) {
  const label = "text-sm font-medium";
  return (
    <form method="get" className="no-print mb-5 flex flex-wrap items-end gap-3">
      <label className={label}>
        Date
        <select name="basis" defaultValue={filters.basis} className="field mt-1 font-normal">
          <option value="DISCHARGE">Discharged</option>
          <option value="SUBMITTED">Submitted</option>
        </select>
      </label>
      <label className={label}>
        From
        <input type="date" name="from" defaultValue={filters.from ?? ""} className="field mt-1 font-normal" />
      </label>
      <label className={label}>
        To
        <input type="date" name="to" defaultValue={filters.to ?? ""} className="field mt-1 font-normal" />
      </label>
      <label className={label}>
        Status
        <select name="status" defaultValue={filters.status ?? ""} className="field mt-1 font-normal">
          <option value="">All</option>
          {CLAIM_STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </label>
      {!isClerk && (
        <label className={label}>
          Facility
          <select name="facility" defaultValue={filters.facilityId ?? ""} className="field mt-1 font-normal">
            <option value="">All</option>
            {FACILITIES.map((facility) => (
              <option key={facility.id} value={facility.id}>
                {facility.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <button className="btn btn-primary">Apply</button>
      <a href="?" className="link py-2 text-sm">
        Clear
      </a>
    </form>
  );
}
