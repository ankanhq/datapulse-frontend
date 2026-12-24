import { useState } from "react";
import { Doughnut } from "react-chartjs-2";
import { ArcElement, Chart as ChartJS, Tooltip } from "chart.js";
import { fmtNumber } from "../lib/format";
import { shareText } from "../lib/shares";
import { chartColors, useTheme } from "../theme";
import { prefersReducedMotion } from "./evidenceVisuals";

ChartJS.register(ArcElement, Tooltip);

const amount = (v) => fmtNumber(v, Math.abs(v) >= 1000 ? 0 : 2);

/** Parts of a whole. Every name, share and amount is written beside the ring, so no
 *  one has to tell the colours apart. Pointing at a part shows it in the middle. */
export default function RoundChart({ parts, measure }) {
  const colors = chartColors(useTheme());
  const [on, setOn] = useState(null);
  const color = (p, i) => (p.rest ? colors.muted : colors.series[i % colors.series.length]);
  const total = parts.reduce((s, p) => s + p.value, 0);
  const middle = parts[on];
  return (
    <div className="grid items-center gap-6 sm:grid-cols-[15rem_1fr] sm:gap-8">
      <div className="relative mx-auto h-56 w-56 sm:h-60 sm:w-60">
        <Doughnut
          role="img"
          aria-label={parts.map((p) => `${p.label} ${shareText(p.share)}`).join(", ")}
          data={{
            labels: parts.map((p) => p.label),
            datasets: [{
              data: parts.map((p) => p.value),
              backgroundColor: parts.map(color),
              borderWidth: 0,
              borderRadius: 7,
              spacing: parts.length > 1 ? 3 : 0,
              hoverOffset: 7,
            }],
          }}
          options={{
            maintainAspectRatio: false,
            cutout: "64%",
            layout: { padding: 8 },
            animation: prefersReducedMotion() ? false : { duration: 700, easing: "easeOutQuart" },
            plugins: { legend: { display: false }, tooltip: { enabled: false } },
            onHover: (_, hit) => setOn(hit[0]?.index ?? null),
          }}
        />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-14 text-center">
          <span className="font-display text-2xl font-semibold tracking-tight text-slate-50">{middle ? shareText(middle.share) : amount(total)}</span>
          <span className="mt-0.5 line-clamp-2 break-words text-xs text-slate-400">{middle ? middle.label : measure}</span>
        </div>
      </div>
      <ul className="min-w-0 divide-y divide-slate-800">
        {parts.map((p, i) => (
          <li
            key={p.label}
            onMouseEnter={() => setOn(i)}
            onMouseLeave={() => setOn(null)}
            className="flex items-center gap-3 py-2.5 text-[15px]"
          >
            <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded-[5px]" style={{ background: color(p, i) }} />
            <span className="min-w-0 flex-1 truncate text-slate-200" title={p.label}>{p.label}</span>
            <span className="tabular-nums text-slate-400">{amount(p.value)}</span>
            <span className="w-12 text-right font-semibold tabular-nums text-slate-50">{shareText(p.share)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
