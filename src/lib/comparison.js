// The sums and sentences behind the Compare page. No React here, so they can be tested.

// The server sends each side's biggest groups, at most this many.
const MOST_GROUPS = 30;
const AGG_LABEL = { sum: "Total", avg: "Average", count: "Rows" };

export function fmt(value, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "-";
  return Number(value).toLocaleString(undefined, { maximumFractionDigits: Math.abs(value) >= 1000 ? 0 : digits });
}

export function fmtSigned(value, agg) {
  const n = Number(value) || 0;
  const sign = n > 0 ? "+" : n < 0 ? "-" : "";
  return `${sign}${fmt(Math.abs(n), agg === "count" ? 0 : 2)}`;
}

export function pct(delta, baseline) {
  const base = Number(baseline) || 0;
  if (!base) return "New";
  if (Number(delta) === 0) return "0%";
  return `${delta >= 0 ? "+" : ""}${((delta / Math.abs(base)) * 100).toFixed(1)}%`;
}

/** Two totals, and how each group differs between them. `over` says the two sides are
 *  the same thing at two times, so it "went up"; two shops or files are only higher
 *  or lower than each other. `measure` is the number column's name, for the sentence. */
export function buildComparison(first, second, agg, { over = true, names = ["", ""], measure = "" } = {}) {
  const baseTotal = Number(first?.total) || 0;
  const currentTotal = Number(second?.total) || 0;
  const delta = currentTotal - baseTotal;

  const known = (side) => agg !== "avg" && (side?.drivers?.length ?? 0) < MOST_GROUPS;
  const rows = new Map();
  for (const [side, data] of [["baseline", first], ["current", second]]) {
    for (const d of data?.drivers || []) {
      rows.set(d.label, { label: d.label, ...rows.get(d.label), [side]: Number(d.value) || 0 });
    }
  }
  const drivers = [...rows.values()]
    // A shop missing from one side sold nothing there, so its total is 0. But it has no
    // average, and when that side's list was cut short, nobody knows what it sold.
    .filter((d) => (d.baseline !== undefined || known(first)) && (d.current !== undefined || known(second)))
    .map(({ label, baseline = 0, current = 0 }) => ({ label, baseline, current, delta: current - baseline }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  const label = measure && agg !== "count" ? `${AGG_LABEL[agg]} ${measure}` : AGG_LABEL[agg];
  const amount = fmt(Math.abs(delta), agg === "count" ? 0 : 2);
  const share = baseTotal ? ` (${pct(delta, baseTotal)})` : "";
  const top = drivers.find((d) => d.delta !== 0);
  let sentence;
  if (over) {
    sentence = delta ? `${label} went ${delta > 0 ? "up" : "down"} by ${amount}${share}.` : `${label} stayed the same.`;
  } else if (!delta) {
    sentence = `${label} ${agg === "count" ? "are" : "is"} the same for ${names[0]} and ${names[1]}.`;
  } else if (agg === "count") {
    sentence = `${names[1]} has ${amount} ${delta > 0 ? "more" : "fewer"} ${Math.abs(delta) === 1 ? "row" : "rows"} than ${names[0]}${share}.`;
  } else {
    sentence = `${label} is ${delta > 0 ? "higher" : "lower"} for ${names[1]} than for ${names[0]}, by ${amount}${share}.`;
  }
  if (top) {
    sentence += over
      ? ` ${top.label} changed the most (${fmtSigned(top.delta, agg)}).`
      : ` The biggest gap is in ${top.label} (${fmtSigned(top.delta, agg)}).`;
  }
  return {
    baseTotal, currentTotal, delta, drivers,
    positives: drivers.filter((d) => d.delta > 0).slice(0, 4),
    negatives: drivers.filter((d) => d.delta < 0).slice(0, 4),
    narrative: sentence,
  };
}
