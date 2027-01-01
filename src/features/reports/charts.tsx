import type { ReactNode } from "react";

export interface Series {
  key: string;
  label: string;
  /** A class, so the colors stay in globals.css. */
  color: string;
}

export interface Group {
  key: string;
  label: string;
  values: Record<string, number>;
}

interface ChartProps {
  title: string;
  series: Series[];
  groups: Group[];
  format: (value: number) => string;
}

/** Rounds the top of the axis up to a clean number: 1, 2, 4, 5 or 10 times a power of ten. */
function axisTop(max: number): number {
  if (max <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 4, 5, 10].find((multiple) => multiple * power >= max) ?? 10;
  return step * power;
}

const compact = new Intl.NumberFormat("en-PH", { notation: "compact" });

export function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel min-w-0">
      <h2 className="mb-4 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Legend({ series }: { series: Series[] }) {
  return (
    <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {series.map(({ key, label, color }) => (
        <li key={key} className="flex items-center gap-1.5">
          <span aria-hidden className={`size-3 rounded-sm ${color}`} />
          {label}
        </li>
      ))}
    </ul>
  );
}

function Tooltip({ group, series, format }: { group: Group } & Pick<ChartProps, "series" | "format">) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden w-max -translate-x-1/2 rounded border border-rule bg-paper px-3 py-2 text-sm shadow-md group-hover:block group-focus-visible:block"
    >
      <p className="font-semibold">{group.label}</p>
      {series.map(({ key, label, color }) => (
        <p key={key} className="flex items-center gap-2">
          <span className={`h-0.5 w-3 ${color}`} />
          <strong className="tabular-nums">{format(group.values[key])}</strong>
          <span className="text-ink-soft">{label}</span>
        </p>
      ))}
    </div>
  );
}

function DataTable({ title, series, groups, format }: ChartProps) {
  return (
    <details className="no-print mt-4">
      <summary className="text-sm font-semibold text-link">Show as a table</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="data-table">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              <td />
              {series.map(({ key, label }) => (
                <th key={key} scope="col" className="num">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <tr key={group.key}>
                <th scope="row" className="border-b! border-rule!">{group.label}</th>
                {series.map(({ key }) => (
                  <td key={key} className="num">
                    {format(group.values[key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Columns per group, either stacked into one bar or side by side. */
export function ColumnChart({ stacked = false, ...props }: ChartProps & { stacked?: boolean }) {
  const { title, series, groups, format } = props;
  if (groups.length === 0) {
    return (
      <ChartCard title={title}>
        <p>No claims match the filters.</p>
      </ChartCard>
    );
  }
  const heights = groups.map(({ values }) => {
    const amounts = series.map(({ key }) => values[key]);
    return stacked ? amounts.reduce((sum, amount) => sum + amount, 0) : Math.max(...amounts);
  });
  const top = axisTop(Math.max(...heights));
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((share) => share * top);
  const share = (value: number) => `${(value / top) * 100}%`;

  return (
    <ChartCard title={title}>
      <Legend series={series} />
      <div className="flex gap-2">
        <div aria-hidden className="flex h-56 flex-col justify-between text-right text-xs text-ink-soft tabular-nums">
          {ticks.map((tick) => (
            <span key={tick} className="-my-2 leading-4">
              {compact.format(tick)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div aria-hidden className="absolute inset-x-0 top-0 flex h-56 flex-col justify-between">
            {ticks.map((tick) => (
              <span key={tick} className="h-px bg-rule" />
            ))}
          </div>
          <div className="relative flex justify-around">
            {groups.map((group) => (
              <div key={group.key} className="min-w-0 flex-1">
                <div
                  tabIndex={0}
                  role="img"
                  aria-label={`${group.label}: ${series.map(({ key, label }) => `${label} ${format(group.values[key])}`).join(", ")}`}
                  className="group relative flex h-56 items-end justify-center gap-0.5 hover:bg-ink/5"
                >
                  <Tooltip group={group} series={series} format={format} />
                  {stacked ? (
                    <div className="flex h-full w-6 flex-col-reverse gap-0.5">
                      {series
                        .filter(({ key }) => group.values[key] > 0)
                        .map(({ key, color }) => (
                          <span key={key} className={`last:rounded-t ${color}`} style={{ height: share(group.values[key]) }} />
                        ))}
                    </div>
                  ) : (
                    series.map(({ key, color }) => (
                      <span
                        key={key}
                        className={`w-full max-w-6 rounded-t ${color}`}
                        style={{ height: share(group.values[key]) }}
                      />
                    ))
                  )}
                </div>
                <p aria-hidden className="mt-1 px-1 text-center text-xs text-ink-soft">
                  {group.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
      <DataTable {...props} />
    </ChartCard>
  );
}

/** One measure, longest first, with the value at the end of each bar. */
export function RankedBars({ title, items }: { title: string; items: { key: string; label: string; count: number }[] }) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <ChartCard title={title}>
      {items.length === 0 ? (
        <p>No claims match the filters.</p>
      ) : (
        <ol className="space-y-3">
          {items.map(({ key, label, count }) => (
            <li key={key}>
              <p className="text-sm">
                <strong>{key}</strong> {label}
              </p>
              <div className="flex items-center gap-2">
                <span aria-hidden className="h-3 rounded-r bg-green-deep" style={{ width: `${(count / max) * 85}%` }} />
                <span className="text-sm font-semibold tabular-nums">
                  {count}
                  <span className="sr-only"> claims</span>
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </ChartCard>
  );
}
