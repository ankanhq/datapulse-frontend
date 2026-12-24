import { useId } from "react";
import { fmtNumber } from "../lib/format";

// A finding drawn as water, from the numbers the backend already sent. Levels
// are true to scale: 30% fills three tenths of the tank, and two tanks share
// one scale. The odd value is a row of a sheet, as on the front page.

const SIZE = "h-32 w-32 shrink-0";
const TOP = -56;
const TALL = 112;
/** Repeats every 60 and is wider than any tank, so it can drift and never run out. */
const WAVE = "M-180 0 q15 -5 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V130 H-180 Z";

/** One tank, `level` (0 to 1) of it full. */
function Tank({ x = -56, w = 112, level, tone = "fill-pulse-400" }) {
  const id = useId();
  // A full or empty tank has no surface to show.
  const y = TOP + TALL * (1 - Math.min(1, Math.max(0, level)));
  return (
    <g>
      <clipPath id={id}><rect x={x} y={TOP} width={w} height={TALL} rx="18" /></clipPath>
      <g clipPath={`url(#${id})`}>
        <rect x={x} y={TOP} width={w} height={TALL} className="fill-slate-700" />
        {level > 0 && (
          <g className="water-rise">
            <g transform={`translate(0 ${y})`}>
              <path d={WAVE} transform="translate(17 -3)" className={`water-drift water-drift-back ${tone}`} opacity="0.4" />
              <path d={WAVE} className={`water-drift ${tone}`} />
            </g>
          </g>
        )}
      </g>
    </g>
  );
}

const Picture = ({ children }) => (
  <svg viewBox="-62 -62 124 124" className={SIZE} aria-hidden="true">{children}</svg>
);

const Share = ({ pct }) => <Picture><Tank level={pct / 100} /></Picture>;

/** Before and after, side by side on one scale. */
function Growth({ from, to }) {
  const max = Math.max(from, to, 1) / 0.88; // room for the surface of the fuller one
  return (
    <Picture>
      <Tank x={-56} w={52} level={from / max} tone="fill-slate-600" />
      <Tank x={4} w={52} level={to / max} />
    </Picture>
  );
}

/** Two columns that move together: two waves in step. */
function Linked() {
  const wave = "M-52 0 c13 -34 26 -34 39 0 s26 34 39 0 s13 -26 26 -20";
  return (
    <Picture>
      <g fill="none" strokeWidth="11" strokeLinecap="round">
        <path d={wave} transform="translate(0 20)" className="stroke-slate-600" />
        <path d={wave} transform="translate(0 -14)" className="stroke-pulse-400" />
      </g>
    </Picture>
  );
}

/** One row of the sheet that runs far past the others (a sketch, not to scale). */
function Odd() {
  return (
    <Picture>
      {[30, 24, 36, 0, 27, 33].map((w, i) => {
        const y = -56 + i * 19.4;
        return w ? (
          <g key={i} className="fill-slate-600">
            <rect x="-56" y={y} width="20" height="13" rx="4" opacity="0.55" />
            <rect x="-31" y={y} width={w} height="13" rx="4" />
          </g>
        ) : (
          <g key={i} fill="rgb(var(--marker))">
            <rect x="-60" y={y - 2.5} width="26" height="18" rx="5" />
            <rect x="-31" y={y - 2.5} width="91" height="18" rx="5" />
          </g>
        );
      })}
    </Picture>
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
