// The numbers on the first page of the PDF, worked out from the chart data the
// server already gives. Nothing here draws or fetches.

import { prettyName } from "./format";

const DAY = 86_400_000;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Only things that make sense added up. A price or a rating doesn't.
const ADDS_UP = /(amount|revenue|sales|income|total|paid|value|units|qty|quantity|sold)/i;
const ORDER = ["amount", "revenue", "sales", "income", "total", "paid", "value", "units", "qty", "quantity", "sold"];
const ID = /(^|[^a-z])(id|no|number|code|key|index|phone|mobile|pin|zip|year)([^a-z]|$)/i;
const PER_ONE = /(price|rate|avg|average|mean|percent|pct|ratio)/i;

/** What the report is about: { date, metric, groups }. Any of them can be missing. */
export function pickColumns(columns) {
  const rank = (name) => ORDER.findIndex((w) => name.toLowerCase().includes(w));
  const spaced = (name) => name.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ");
  const metric = columns
    .filter((c) => c.type === "number" && ADDS_UP.test(c.name) && !ID.test(spaced(c.name)) && !PER_ONE.test(c.name))
    .sort((a, b) => rank(a.name) - rank(b.name))[0]?.name ?? null;
  const groups = columns
    .filter((c) => c.type === "text" && c.distinct >= 2 && c.distinct <= 30 && !ID.test(spaced(c.name)))
    .slice(0, 2);
  return { date: columns.find((c) => c.type === "date" && c.min && c.max)?.name ?? null, metric, groups };
}

export function metricLabel(metric) {
  if (!metric) return "Rows";
  const name = prettyName(metric);
  return /total/i.test(name) ? name : `Total ${name[0].toLowerCase()}${name.slice(1)}`;
}

// Days are handled as UTC midnights, so no time zone can shift them.
const toDay = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso));
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
};
export const dayLabel = (t, opts = { day: "numeric", month: "short" }) =>
  new Date(t).toLocaleDateString(undefined, { ...opts, timeZone: "UTC" });

const sum = (list) => list.reduce((n, d) => n + d.value, 0);

/** Every day from first to last, with a zero where the file has no rows. */
export function fillDays(points) {
  const byDay = new Map();
  for (const p of points) {
    const t = toDay(p.time);
    if (t !== null) byDay.set(t, (byDay.get(t) ?? 0) + (Number(p.value) || 0));
  }
  if (!byDay.size) return [];
  const ts = [...byDay.keys()];
  const last = Math.max(...ts);
  const days = [];
  for (let t = Math.min(...ts); t <= last; t += DAY) days.push({ t, value: byDay.get(t) ?? 0, open: byDay.has(t) });
  return days;
}

/** Bars that fit the page: days, then weeks from Monday, then months. A first or
 *  last bar that the file only partly covers is marked `part`. */
export function toBars(days) {
  const unit = days.length <= 62 ? "day" : days.length <= 62 * 7 ? "week" : "month";
  if (unit === "day") return { unit, bars: days.map((d) => ({ t: d.t, value: d.value, part: false })) };
  const startOf = (t) => {
    const d = new Date(t);
    return unit === "week"
      ? t - ((d.getUTCDay() + 6) % 7) * DAY
      : Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  };
  const endOf = (t) => {
    const d = new Date(t);
    return unit === "week" ? t + 7 * DAY : Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  };
  const map = new Map();
  for (const d of days) map.set(startOf(d.t), (map.get(startOf(d.t)) ?? 0) + d.value);
  const bars = [...map].map(([t, value]) => ({ t, value, part: false }));
  if (bars[0].t < days[0].t) bars[0].part = true;
  if (endOf(bars.at(-1).t) > days.at(-1).t + DAY) bars.at(-1).part = true;
  return { unit, bars };
}

/** The last 7 days in the file against the 7 before them. */
export function lastWeek(days) {
  if (days.length < 14) return null;
  const now = sum(days.slice(-7));
  const was = sum(days.slice(-14, -7));
  return was > 0 ? { now, was, pct: Math.round(((now - was) / was) * 100) } : null;
}

const middle = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2;
};

/** The weekday whose usual day is highest: the middle one of all the Mondays, and so on, so one
 *  huge sale can't win its day. Ask works it out the same way. */
export function bestWeekday(days) {
  const by = DAYS.map(() => []);
  for (const d of days) if (d.open) by[new Date(d.t).getUTCDay()].push(d.value);
  const known = by.map((v, i) => ({ name: DAYS[i], n: v.length, avg: middle(v) })).filter((d) => d.n >= 2);
  if (days.length < 14 || known.length < 3) return null;
  known.sort((a, b) => b.avg - a.avg);
  return known[0].avg > known[1].avg ? known[0] : null;
}

/** Totals per group, biggest first, with whatever the server left out as one line. */
export function groupTotals(series, total) {
  const rows = series
    .map((s) => ({ name: String(s.key), value: s.values.reduce((n, v) => n + (Number(v) || 0), 0) }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
  const top = rows.slice(0, 6);
  const rest = total - sum(top);
  if (rest > Math.abs(total) * 0.005) top.push({ name: "Everything else", value: rest, rest: true });
  return top;
}
