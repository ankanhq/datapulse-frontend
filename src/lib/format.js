// Display formatting shared by the table, column profiles and charts.

/** "product_line" -> "Product line". Used for labels only, never for lookups. */
export function prettyName(name) {
  const s = String(name || "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return s ? s[0].toUpperCase() + s.slice(1) : "";
}

/** The same, for the middle of a sentence: "units sold", with the file's own capitals. */
export const plainName = (name) => String(name || "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();

export function fmtNumber(v, digits = 2) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "–";
  return Number(v).toLocaleString(undefined, { maximumFractionDigits: digits });
}

// The API returns wall-clock values with no zone ("2026-06-26",
// "2026-06-26T13:36:09"). Read the parts directly: `new Date("2026-06-26")` is
// UTC midnight, which shows as the day before anywhere west of Greenwich.
function parseParts(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(value ?? ""));
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
}

export function fmtDate(value) {
  const d = parseParts(value);
  if (!d) return value === null || value === undefined ? "–" : String(value);
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** Axis labels for a list of buckets: as short as the interval allows. */
export function dateAxisLabels(values, interval) {
  const dates = values.map(parseParts);
  const known = dates.filter(Boolean);
  const oneYear = known.length > 0 && known[0].getFullYear() === known[known.length - 1].getFullYear();
  const opts =
    interval === "year"
      ? { year: "numeric" }
      : interval === "month" || interval === "quarter"
        ? { month: "short", year: "numeric" }
        : interval === "hour" || interval === "minute"
          ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }
          : { day: "numeric", month: "short", ...(oneYear ? {} : { year: "numeric" }) };
  const f = new Intl.DateTimeFormat(undefined, opts);
  return dates.map((d, i) => (d ? f.format(d) : String(values[i])));
}

/** "1 row", "2,340 rows". */
export const countOf = (n, word) => `${Number(n).toLocaleString()} ${word}${Number(n) === 1 ? "" : "s"}`;
