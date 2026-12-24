import { useQuery } from "@tanstack/react-query";
import { fetchChart } from "../api";
import { fmtDate, fmtNumber } from "../lib/format";
import Icon from "./icons";

// One row per column with a small picture of what's in it. Picking a row charts
// that column. Each picture is one small query, so very wide files only get
// them for the first few columns.
const MAX_PREVIEWS = 16;

/** Same params (and so the same cache entry) as the main chart's default view. */
export function defaultChartParams(col) {
  if (col.type === "date") return { chart_type: "time_series", column: col.name, agg: "count" };
  if (col.type === "number") return { chart_type: "numeric_histogram", column: col.name };
  return { chart_type: "category_counts", column: col.name };
}

/** At most `n` bars, by summing neighbours. */
function bucket(values, n = 40) {
  if (values.length <= n) return values;
  const out = Array(n).fill(0);
  values.forEach((v, i) => (out[Math.floor((i * n) / values.length)] += v));
  return out;
}

function MiniBars({ values }) {
  const bars = bucket(values);
  const max = Math.max(...bars, 1);
  const w = 100 / bars.length;
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="h-7 w-full text-pulse-400" aria-hidden="true">
      {bars.map((v, i) => {
        const h = v ? Math.max(1.5, (v / max) * 28) : 0;
        return <rect key={i} x={i * w} y={28 - h} width={w * 0.78} height={h} fill="currentColor" />;
      })}
    </svg>
  );
}

function MiniShare({ points, total }) {
  const top = points[0];
  if (!top || !total) return null;
  const pct = (top.count / total) * 100;
  return (
    <div className="flex h-7 flex-col justify-center gap-1">
      <div className="h-1.5 overflow-hidden rounded-sm bg-slate-800">
        <div className="h-full bg-pulse-400" style={{ width: `${pct}%` }} />
      </div>
      <p className="truncate text-xs text-slate-400">
        {top.label ?? "(blank)"} is {pct < 1 ? "under 1" : Math.round(pct)}%
      </p>
    </div>
  );
}

function Preview({ datasetId, col, total }) {
  const params = defaultChartParams(col);
  const { data, isError } = useQuery({
    queryKey: ["chart", datasetId, params],
    queryFn: () => fetchChart(datasetId, params),
    placeholderData: undefined,
  });
  if (isError) return <p className="text-xs text-slate-500">No preview</p>;
  if (!data) return <div className="h-7 rounded-sm bg-slate-800/60" />;
  const points = data.data ?? [];
  if (col.type === "text") return <MiniShare points={points} total={total} />;
  return <MiniBars values={points.map((p) => p.count ?? p.value ?? 0)} />;
}

function describe(col) {
  if (col.type === "number") return `${fmtNumber(col.min)} to ${fmtNumber(col.max)}, average ${fmtNumber(col.avg)}`;
  if (col.type === "date") return `${fmtDate(col.min)} to ${fmtDate(col.max)}`;
  if (col.distinct === 1) return "The same in every row that has one";
  return `${fmtNumber(col.distinct)} different values`;
}

export default function ColumnProfiles({ datasetId, summary, selected, onSelect }) {
  return (
    <section className="panel">
      <h2 className="px-4 pb-1 pt-4 text-base font-semibold text-slate-50 sm:px-5">Columns</h2>
      <p className="px-4 pb-3 text-sm text-slate-400 sm:px-5">Pick one to chart it above.</p>
      <ul className="border-t border-slate-800">
        {summary.columns.map((col, i) => {
          const active = col.name === selected;
          return (
            <li key={col.name} className="border-b border-slate-800 last:border-0">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(col.name)}
                className={`grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-4 gap-y-1 px-4 py-2.5 text-left transition-colors sm:px-5 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_minmax(0,1.3fr)] ${
                  active ? "bg-pulse-500/10" : "hover:bg-slate-800/50"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5" title={`${col.name} (${col.type})`}>
                  <span className={active ? "text-pulse-400" : "text-slate-500"}>
                    <Icon name={col.type} />
                  </span>
                  <span className="truncate text-sm font-medium text-slate-100">{col.name}</span>
                  <span className="sr-only">, {col.type} column</span>
                </span>
                {i < MAX_PREVIEWS ? (
                  <Preview datasetId={datasetId} col={col} total={summary.total_rows} />
                ) : (
                  <span />
                )}
                <span className="tabular col-span-2 text-sm text-slate-400 md:col-span-1 md:text-right">{describe(col)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
