import { fmtNumber } from "../lib/format";

// A finding drawn as bubbles, from the numbers the backend already sent.
// Every picture is true to scale: lit bubbles are a percentage of 100, and
// circles compare by area.

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const sunflower = (i, pitch) => {
  const d = pitch * Math.sqrt(i + 0.4);
  return [d * Math.cos(i * GOLDEN), d * Math.sin(i * GOLDEN)];
};

/** 100 bubbles, `pct` of them lit. */
function Share({ pct }) {
  const lit = Math.round(pct);
  return (
    <svg viewBox="-62 -62 124 124" className="h-32 w-32 shrink-0" aria-hidden="true">
      {Array.from({ length: 100 }, (_, i) => {
        const [x, y] = sunflower(i, 5.7);
        return <circle key={i} cx={x} cy={y} r="4.4" className={i < lit ? "fill-pulse-400" : "fill-slate-700"} />;
      })}
    </svg>
  );
}

/** Before and after, by area. */
function Growth({ from, to }) {
  const max = Math.max(from, to, 1);
  const r = (v) => 40 * Math.sqrt(v / max);
  return (
    <svg viewBox="-62 -62 124 124" className="h-32 w-32 shrink-0" aria-hidden="true">
      <circle cx="14" cy="8" r={r(to)} className="fill-pulse-400" />
      <circle cx={-56 + r(from)} cy={-56 + r(from)} r={r(from)} className="fill-slate-600" stroke="rgb(var(--slate-900))" strokeWidth="5" />
    </svg>
  );
}

/** Two columns that move together: linked rings. */
function Linked() {
  return (
    <svg viewBox="-62 -62 124 124" className="h-32 w-32 shrink-0" fill="none" strokeWidth="11" aria-hidden="true">
      <circle cx="-17" cy="0" r="31" className="stroke-slate-600" />
      <circle cx="17" cy="0" r="31" className="stroke-pulse-400" />
      <path d="M -17 -31 A 31 31 0 0 1 14 0" className="stroke-slate-600" />
    </svg>
  );
}

/** The odd value against a crowd of ordinary ones (a sketch, so not to scale). */
function Odd() {
  return (
    <svg viewBox="-62 -62 124 124" className="h-32 w-32 shrink-0" aria-hidden="true">
      {Array.from({ length: 46 }, (_, i) => {
        const [x, y] = sunflower(i, 4.6);
        return <circle key={i} cx={x - 28} cy={y + 24} r="3.3" className="fill-slate-600" />;
      })}
      <circle cx="22" cy="-20" r="35" fill="rgb(var(--marker))" />
    </svg>
  );
}

/** The rows of a file, with the few that turned into findings lit up. */
export function Crowd({ found }) {
  const lit = [23, 58, 87].slice(0, found);
  const dots = Array.from({ length: 100 }, (_, i) => [i, ...sunflower(i, 5.7)]);
  return (
    <svg viewBox="-66 -66 132 132" aria-hidden="true">
      {dots.map(([i, x, y]) => <circle key={i} cx={x} cy={y} r="3.6" className="fill-slate-700" />)}
      {dots.filter(([i]) => lit.includes(i)).map(([i, x, y]) => <circle key={i} cx={x} cy={y} r="9" fill="rgb(var(--marker))" />)}
    </svg>
  );
}

/** { value, figure } for a finding, or null when its numbers have no picture. */
export function findingFigure(metrics = {}) {
  const m = metrics;
  if (Number.isFinite(m.busiest_weekday_pct)) {
    return { value: `${fmtNumber(m.busiest_weekday_pct, 0)}%`, figure: <Share pct={m.busiest_weekday_pct} /> };
  }
  const top = Array.isArray(m.top_movers) ? m.top_movers[0] : null;
  if (top && Number.isFinite(top.first_half) && Number.isFinite(top.second_half)) {
    const change = top.first_half > 0 ? ((top.second_half - top.first_half) / top.first_half) * 100 : null;
    return {
      value: change === null ? fmtNumber(top.second_half) : `${change > 0 ? "+" : change < 0 ? "−" : ""}${fmtNumber(Math.abs(change), 0)}%`,
      figure: <Growth from={top.first_half} to={top.second_half} />,
    };
  }
  if (Number.isFinite(m.outlier_count) && Number.isFinite(m.max_outlier)) {
    const one = m.outlier_count === 1;
    return { value: one ? fmtNumber(m.max_outlier) : `${fmtNumber(m.outlier_count)} rows`, figure: <Odd />, marked: true };
  }
  if (m.worst_missing_pct > 0) {
    return { value: `${fmtNumber(m.worst_missing_pct, 0)}% blank`, figure: <Share pct={100 - m.worst_missing_pct} /> };
  }
  if (Number.isFinite(m.pearson_r) && !m.all_clear) {
    return { value: "Linked", figure: <Linked /> };
  }
  if (Number.isFinite(m.share_pct)) {
    return { value: `${fmtNumber(m.share_pct, 0)}%`, figure: <Share pct={m.share_pct} /> };
  }
  return null;
}
