// How sure a finding is, as one word and three bars. The two scores behind it are
// with the rest of the numbers under "See the proof".

export function strengthOf(insight) {
  if (insight.is_limitation) return { label: "Not enough data", bars: 0 };
  if (insight.supporting_metrics?.rare_but_real) return { label: "Clear, but rare", bars: 3 };
  const score = insight.trust_score;
  if (score >= 70) return { label: "Strong", bars: 3 };
  if (score >= 40) return { label: "Medium", bars: 2 };
  return { label: "Weak, so treat it as a hint", bars: 1 };
}

export default function Strength({ insight }) {
  const { label, bars } = strengthOf(insight);
  return (
    <span className="inline-flex items-center gap-2 text-sm text-slate-300">
      <span aria-hidden="true" className="flex items-end gap-[3px]">
        {[7, 11, 15].map((h, i) => (
          <span key={h} style={{ height: h }} className={`w-[5px] rounded-sm ${i < bars ? "bg-pulse-500" : "bg-slate-700"}`} />
        ))}
      </span>
      {label}
    </span>
  );
}

/** Checks that found nothing, one line each. */
export function QuietChecks({ items }) {
  if (!items.length) return null;
  return (
    <section>
      <h3 className="font-display text-xl font-semibold tracking-tight text-slate-50">Also checked</h3>
      <ul className="panel mt-3 divide-y divide-slate-800">
        {items.map((i) => (
          <li key={i.id} id={`insight-${i.id}`} className="scroll-mt-32 px-4 py-3 sm:grid sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6 sm:px-5">
            <p className="text-sm font-medium text-slate-100">{i.title}</p>
            <p className="mt-0.5 text-sm text-slate-400 sm:mt-0">{i.explanation.replace(/\s*\([^()]*\)\s*$/, "")}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
