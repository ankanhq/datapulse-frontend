import { fmtNumber } from "../lib/format";

// Small charts drawn from the numbers behind a finding, shared by Evidence and
// saved reports. Plain HTML bars with their values printed beside them.

export function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

const WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function Bars({ rows, label }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul aria-label={label} className="mt-4 space-y-1.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
          <span className={`truncate ${r.strong ? "font-medium text-slate-50" : "text-slate-400"}`}>{r.label}</span>
          <span className="block h-2.5">
            <span
              className={`block h-full rounded-r-sm ${r.strong ? "bg-pulse-400" : "bg-slate-600"}`}
              style={{ width: `${Math.max(1, (r.value / max) * 100)}%` }}
            />
          </span>
          <span className={`tabular text-right ${r.strong ? "font-medium text-slate-50" : "text-slate-400"}`}>{r.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Before and after for each group, on one shared scale. */
function Movers({ rows }) {
  const max = Math.max(...rows.flatMap((r) => [r.first_half, r.second_half]), 1);
  return (
    <div className="mt-4">
      <p className="flex gap-4 text-xs text-slate-400">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-slate-600" />Earlier half</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-pulse-400" />Later half</span>
      </p>
      <ul className="mt-2 space-y-2">
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
            <span className="truncate text-slate-200">{r.label}</span>
            <span className="space-y-0.5">
              <span className="block h-1.5 rounded-r-sm bg-slate-600" style={{ width: `${Math.max(1, (r.first_half / max) * 100)}%` }} />
              <span className="block h-1.5 rounded-r-sm bg-pulse-400" style={{ width: `${Math.max(1, (r.second_half / max) * 100)}%` }} />
            </span>
            <span className="tabular text-right text-slate-400">
              {fmtNumber(r.first_half)} to <span className="font-medium text-slate-50">{fmtNumber(r.second_half)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The picture for a finding, when its numbers have one. Otherwise nothing. */
export function InsightVisual({ metrics = {} }) {
  const { weekday_counts: week, busiest_weekday: busiest, top_movers: movers } = metrics;
  if (week && typeof week === "object") {
    const rows = WEEK.filter((d) => d in week).map((d) => ({
      label: d, value: week[d], text: fmtNumber(week[d]), strong: d === busiest,
    }));
    if (rows.length > 1) return <Bars rows={rows} label="Rows per weekday" />;
  }
  if (Array.isArray(movers) && movers.length && movers.every((m) => Number.isFinite(m.first_half) && Number.isFinite(m.second_half))) {
    return <Movers rows={movers.slice(0, 4)} />;
  }
  if (Number.isFinite(metrics.share_pct) && metrics.dominant_value != null) {
    const rows = [{ label: String(metrics.dominant_value), value: metrics.share_pct, text: `${fmtNumber(metrics.share_pct, 0)}%`, strong: true }];
    if (metrics.runner_up != null && Number.isFinite(metrics.runner_up_share_pct)) {
      rows.push({ label: String(metrics.runner_up), value: metrics.runner_up_share_pct, text: `${fmtNumber(metrics.runner_up_share_pct, 0)}%` });
    }
    return <Bars rows={rows} label="Share of rows" />;
  }
  return null;
}
