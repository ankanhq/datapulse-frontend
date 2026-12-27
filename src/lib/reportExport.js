// Builds the PDF report in the browser. Page one is the business at a glance:
// the total, what changed, the trend and where it comes from. Then each finding
// with the rows that prove it. Everything is drawn as real text and shapes.
//
// The look: ink on white, and one yellow marker for the thing worth seeing.

import { deriveTakeaways, cleanTitle } from "../components/keyTakeaways";
import { findingValue } from "./findingValue";
import { CAPTION } from "./chartExport";
import { fmtDate, fmtNumber, prettyName } from "./format";
import { bestWeekday, dayLabel, fillDays, groupTotals, lastWeek, metricLabel, pickColumns, toBars } from "./reportNumbers";
import regularUrl from "../assets/fonts/Geist-Regular.ttf?url";
import semiboldUrl from "../assets/fonts/Geist-SemiBold.ttf?url";

const INK = "#0d1b22";
const SOFT = "#52636b";
const FAINT = "#83929a";
const LINE = "#e3e8ea";
const TRACK = "#eef1f2";
const BAR = "#0f68a2"; // the app's water blue
const PART = "#b5cddd";
const MARKER = "#ffd84d";
const MARKER_TINT = "#fff7d6";
const DOT = "#12a594"; // the logo's one coloured dot

const PAGE_W = 595.28; // A4, in points
const PAGE_H = 841.89;
const M = 48;
const W = PAGE_W - M * 2;
const BOTTOM = PAGE_H - 62; // content stops here; the footer sits below

const PROOF_ROWS = 5;
const PROOF_COLUMNS = 6;

const plural = (n, word) => `${fmtNumber(n)} ${word}${n === 1 ? "" : "s"}`;
const whole = (n) => fmtNumber(n, Math.abs(n) >= 100 ? 0 : 2);

async function fontBase64(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("The report's font didn't load. Please try again.");
  const bytes = new Uint8Array(await res.arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}

/** Text helpers for one document. A PDF only shows letters its embedded font
 *  has, so anything else (Bengali, Hindi, Chinese, emoji…) is drawn by the
 *  browser's own fonts and placed as a small picture instead of coming out as
 *  garbage. */
function typesetter(doc) {
  const known = {};
  for (const weight of ["normal", "bold"]) {
    doc.setFont("Geist", weight);
    known[weight] = doc.internal.getFont().metadata;
  }
  const covered = (str, weight) =>
    Array.from(str).every((ch) => ch.length === 1 && known[weight].characterToGlyph(ch.charCodeAt(0)) > 0);

  const ctx = document.createElement("canvas").getContext("2d");
  const cssFont = (size, weight) => `${weight === "bold" ? 600 : 400} ${size}px "Geist Variable", system-ui, sans-serif`;

  function width(str, size, weight) {
    if (covered(str, weight)) {
      doc.setFont("Geist", weight);
      doc.setFontSize(size);
      return doc.getTextWidth(str);
    }
    ctx.font = cssFont(size, weight);
    return ctx.measureText(str).width;
  }

  /** `y` is the baseline. */
  function text(str, x, y, { size = 9.5, weight = "normal", color = INK, align = "left" } = {}) {
    const s = String(str);
    if (!s) return;
    const w = width(s, size, weight);
    const left = align === "right" ? x - w : x;
    if (covered(s, weight)) {
      doc.setTextColor(color);
      doc.text(s, left, y);
      return;
    }
    const k = 4;
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil((w + 2) * k);
    canvas.height = Math.ceil(size * 1.8 * k);
    const g = canvas.getContext("2d");
    g.scale(k, k);
    g.font = cssFont(size, weight);
    g.fillStyle = color;
    g.fillText(s, 0, size * 1.25);
    doc.addImage(canvas.toDataURL("image/png"), "PNG", left, y - size * 1.25, canvas.width / k, canvas.height / k, undefined, "FAST");
  }

  function clip(str, max, size, weight = "normal") {
    const s = String(str).replace(/\s+/g, " ").trim();
    if (width(s, size, weight) <= max) return s;
    const chars = Array.from(s);
    let lo = 0;
    let hi = chars.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (width(`${chars.slice(0, mid).join("")}…`, size, weight) <= max) lo = mid;
      else hi = mid - 1;
    }
    return `${chars.slice(0, lo).join("").trimEnd()}…`;
  }

  function wrap(str, max, size, weight = "normal", maxLines = 4) {
    const words = String(str).replace(/\s+/g, " ").trim().split(" ");
    const lines = [];
    let line = "";
    while (words.length) {
      const next = line ? `${line} ${words[0]}` : words[0];
      if (!line || width(next, size, weight) <= max) {
        line = next;
        words.shift();
      } else if (lines.length === maxLines - 1) {
        break;
      } else {
        lines.push(line);
        line = "";
      }
    }
    lines.push(words.length ? clip(`${line} ${words.join(" ")}`, max, size, weight) : clip(line, max, size, weight));
    return lines;
  }

  return { text, width, clip, wrap };
}

function drawLogo(doc, x, y, h) {
  const u = h / 100;
  doc.setFillColor(INK);
  for (const [rx, ry, rw] of [[0, 0, 64], [0, 26.7, 30], [0, 53.3, 64], [0, 80, 30], [58, 80, 34]]) {
    doc.roundedRect(x + rx * u, y + ry * u, rw * u, 20 * u, 10 * u, 10 * u, "F");
  }
  doc.setFillColor(DOT);
  doc.circle(x + 80 * u, y + 33 * u, 16 * u, "F");
}

/** The headline findings with their big number and the rows behind them. */
export function reportFindings(insights) {
  const byId = Object.fromEntries((insights?.insights ?? []).map((i) => [i.id, i]));
  return deriveTakeaways(insights).map((t) => {
    const full = byId[`top_insight_${t.rank}`] ?? byId[t.source_insight];
    const figure = findingValue(full?.supporting_metrics);
    return {
      text: t.text,
      value: figure?.value ?? null,
      marked: !!figure?.marked,
      title: cleanTitle(full?.title) || t.text,
      rowIds: full?.evidence_rows ?? [],
      columns: full?.evidence_columns ?? [],
    };
  });
}

/** Up to PROOF_COLUMNS column names in file order, always keeping the ones the
 *  finding is about. */
export function proofColumns(all, involved) {
  const keep = new Set(involved.filter((c) => all.includes(c)).slice(0, PROOF_COLUMNS));
  for (const c of all) {
    if (keep.size >= PROOF_COLUMNS) break;
    keep.add(c);
  }
  return all.filter((c) => keep.has(c));
}

/** Ask the server for page one's numbers. Any part that fails is left out. */
async function glance(summary, getChart) {
  const { date, metric, groups } = pickColumns(summary.columns);
  const agg = metric ? { agg: "sum", y_column: metric } : { agg: "count" };
  const ask = (params) => getChart(params).catch(() => null);
  if (!date) {
    const counts = await Promise.all(groups.map((g) => ask({ chart_type: "category_counts", column: g.name })));
    return {
      label: "Rows",
      total: summary.total_rows,
      days: [],
      groups: groups.map((g, i) => ({
        name: g.name,
        exact: true,
        rows: groupTotals((counts[i]?.data ?? []).map((d) => ({ key: d.label ?? "(blank)", values: [d.count] })), summary.total_rows),
      })),
    };
  }
  const time = { chart_type: "time_series", column: date, interval: "day", ...agg };
  const [trend, ...splits] = await Promise.all([ask(time), ...groups.map((g) => ask({ ...time, split_by: g.name }))]);
  const total = (trend?.data ?? []).reduce((n, p) => n + (Number(p.value) || 0), 0);
  return {
    label: metric && trend ? metricLabel(metric) : "Rows",
    total: trend ? total : summary.total_rows,
    // Files covering many years come back in weeks; the day-by-day facts need days.
    days: trend?.interval === "day" ? fillDays(trend.data) : [],
    groups: groups.map((g, i) => ({
      name: g.name,
      // The server sends the 8 most common values, so with more than that
      // "the biggest" can't be claimed.
      exact: g.distinct <= 8,
      rows: groupTotals(splits[i]?.series ?? [], total),
    })),
  };
}

/**
 * Generate and download the PDF report.
 * @param {object} args
 * @param {string} args.datasetName
 * @param {object} args.summary  { total_rows, total_columns, columns }
 * @param {object|null} args.insights  the insights report, or null if it didn't load
 * @param {(params: object) => Promise<object>} args.getChart
 * @param {(ids: number[]) => Promise<{data: object[]}>} args.getRows
 */
export async function downloadReport({ datasetName, summary, insights, getChart, getRows }) {
  const findings = reportFindings(insights);
  // Lazily loaded so jsPDF stays out of the main bundle.
  const [{ jsPDF }, regular, semibold, numbers, proofs] = await Promise.all([
    import("jspdf"),
    fontBase64(regularUrl),
    fontBase64(semiboldUrl),
    glance(summary, getChart),
    Promise.all(
      findings.map((f) =>
        f.rowIds.length
          ? getRows(f.rowIds.slice(0, PROOF_ROWS)).then((r) => r.data ?? []).catch(() => [])
          : []
      )
    ),
  ]);

  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4", compress: true });
  doc.addFileToVFS("Geist-Regular.ttf", regular);
  doc.addFont("Geist-Regular.ttf", "Geist", "normal");
  doc.addFileToVFS("Geist-SemiBold.ttf", semibold);
  doc.addFont("Geist-SemiBold.ttf", "Geist", "bold");
  const name = String(datasetName || "Report").replace(/\.(csv|tsv|txt|xlsx?)$/i, "");
  doc.setProperties({ title: `${name} report`, creator: "Rowmira" });
  const { text, width, clip, wrap } = typesetter(doc);

  const rule = (y, color = LINE, x = M, w = W) => {
    doc.setDrawColor(color);
    doc.setLineWidth(0.6);
    doc.line(x, y, x + w, y);
  };
  const box = (x, y, w, h, color, r = 0) => {
    doc.setFillColor(color);
    if (r) doc.roundedRect(x, y, w, h, r, r, "F");
    else doc.rect(x, y, w, h, "F");
  };
  /** Text on a stroke of yellow marker. */
  const marked = (str, x, y, opts) => {
    const w = width(str, opts.size, opts.weight);
    const left = opts.align === "right" ? x - w : x;
    box(left - 3, y - opts.size * 0.42, w + 6, opts.size * 0.52, MARKER);
    text(str, x, y, opts);
  };

  // ---- Page 1: the business at a glance ----
  drawLogo(doc, M, 40, 15);
  text("Rowmira", M + 20, 52, { size: 11.5, weight: "bold" });
  const today = new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
  text(today, M + W, 52, { color: SOFT, align: "right" });

  let y = 108;
  for (const line of wrap(name, W, 24, "bold", 2)) {
    text(line, M, y, { size: 24, weight: "bold" });
    y += 28;
  }
  y -= 10;
  const dateCol = summary.columns.find((c) => c.type === "date" && c.min && c.max);
  const size = plural(summary.total_rows, "row");
  text(dateCol ? `${fmtDate(dateCol.min)} to ${fmtDate(dateCol.max)}, ${size}` : size, M, y, { size: 10.5, color: SOFT });

  y += 50;
  text(numbers.label, M, y, { size: 11, color: SOFT });
  let big = 58;
  while (big > 30 && width(whole(numbers.total), big, "bold") > W) big -= 2;
  y += big * 0.92;
  text(whole(numbers.total), M - 2, y, { size: big, weight: "bold" });

  // Up to three plain facts under the total.
  const week = lastWeek(numbers.days);
  const best = bestWeekday(numbers.days);
  const lead = numbers.groups.find((g) => g.exact && g.rows.length > 1 && !g.rows[0].rest);
  const facts = [
    week && {
      title: "Last 7 days",
      value: week.pct === 0 ? "No change" : `${week.pct > 0 ? "Up" : "Down"} ${fmtNumber(Math.abs(week.pct))}%`,
      note: `${whole(week.now)}, was ${whole(week.was)}`,
    },
    best && { title: "Best day of the week", value: best.name, note: `${whole(best.avg)} on a usual one` },
    lead && {
      title: `Biggest ${prettyName(lead.name).toLowerCase()}`,
      value: lead.rows[0].name,
      note: `${fmtNumber((lead.rows[0].value / numbers.total) * 100, 0)}% of the total`,
    },
  ].filter(Boolean);
  y += 30;
  if (facts.length) {
    const cw = W / 3;
    rule(y);
    facts.forEach((f, i) => {
      const x = M + i * cw;
      text(clip(f.title, cw - 16, 9.5), x, y + 20, { color: SOFT });
      text(clip(f.value, cw - 16, 17, "bold"), x, y + 42, { size: 17, weight: "bold" });
      text(clip(f.note, cw - 16, 9.5), x, y + 58, { color: SOFT });
    });
    y += 76;
    rule(y);
  }

  // The trend: ink bars, the highest one in marker yellow.
  if (numbers.days.length > 1) {
    const { unit, bars } = toBars(numbers.days);
    const max = Math.max(...bars.map((b) => b.value));
    if (max > 0) {
      y += 32;
      text(`${numbers.label === "Rows" ? "Rows" : prettyName(numbers.label.replace(/^Total /, ""))} by ${unit}`, M, y, { size: 12, weight: "bold" });
      const h = 128;
      const top = y + 30;
      const base = top + h;
      const step = W / bars.length;
      const bw = Math.min(step * 0.72, 34);
      const peak = bars.findIndex((b) => b.value === max);
      const pretty = (t) => dayLabel(t, unit === "month" ? { month: "short", year: "numeric" } : undefined);
      bars.forEach((b, i) => {
        if (b.value <= 0) return;
        const bh = Math.max((b.value / max) * h, 1);
        box(M + i * step + (step - bw) / 2, base - bh, bw, bh, i === peak ? MARKER : b.part ? PART : BAR, Math.min(1.5, bw / 3, bh / 2));
      });
      rule(base, FAINT);
      const said = `${unit === "week" ? "Week of " : ""}${pretty(bars[peak].t)}: ${whole(max)}`;
      const sw = width(said, 9.5, "bold");
      const cx = M + (peak + 0.5) * step;
      text(said, Math.max(M, Math.min(cx - sw / 2, M + W - sw)), top - 7, { size: 9.5, weight: "bold" });
      const shown = Math.min(bars.length, 5);
      for (let k = 0; k < shown; k += 1) {
        const i = shown === 1 ? 0 : Math.round((k * (bars.length - 1)) / (shown - 1));
        const s = pretty(bars[i].t);
        const sW = width(s, 8.5, "normal");
        const x = M + (i + 0.5) * step - sW / 2;
        text(s, Math.max(M, Math.min(x, M + W - sW)), base + 14, { size: 8.5, color: SOFT });
      }
      y = base + 14;
      if (bars.some((b) => b.part)) {
        y += 14;
        text(`Lighter bars are ${unit}s the file only partly covers.`, M, y, { size: 8.5, color: FAINT });
      }
    }
  }

  // Where it comes from, side by side.
  const parts = numbers.groups.filter((g) => g.rows.length > 1);
  if (parts.length) {
    y += 34;
    const gap = 36;
    const cw = parts.length === 1 ? W : (W - gap) / 2;
    parts.forEach((g, i) => {
      const x = M + i * (cw + gap);
      let gy = y;
      text(clip(`By ${prettyName(g.name).toLowerCase()}`, cw, 12, "bold"), x, gy, { size: 12, weight: "bold" });
      const max = Math.max(...g.rows.map((r) => r.value));
      const fit = Math.max(2, Math.floor((BOTTOM - gy - 12) / 25));
      gy += 21;
      for (const r of g.rows.slice(0, fit)) {
        const v = whole(r.value);
        text(clip(r.name, cw - width(v, 9.5, "bold") - 12, 9.5), x, gy, { size: 9.5, color: r.rest ? SOFT : INK });
        text(v, x + cw, gy, { size: 9.5, weight: "bold", align: "right" });
        box(x, gy + 5.5, cw, 3, TRACK, 1.5);
        box(x, gy + 5.5, Math.max((r.value / max) * cw, 3), 3, r.rest ? PART : BAR, 1.5);
        gy += 25;
      }
    });
  }

  // ---- Next pages: each finding with the rows that prove it ----
  const need = (h) => {
    if (y + h <= BOTTOM) return;
    doc.addPage();
    y = 62;
  };
  const types = Object.fromEntries(summary.columns.map((c) => [c.name, c.type]));
  const names = summary.columns.map((c) => c.name);
  if (findings.length) {
    y = PAGE_H;
    need(1);
    text("What stands out", M, y, { size: 20, weight: "bold" });
    text("Each one comes with rows straight from your file.", M, y + 18, { size: 10.5, color: SOFT });
    y += 44;
  }
  findings.forEach((f, n) => {
    const rows = proofs[n];
    const numberW = 138;
    const x = f.value ? M + numberW + 14 : M;
    const lines = wrap(f.text, M + W - x, 11.5, "normal", 4);
    const headH = Math.max(54, 22 + lines.length * 16 + 8);
    const tableH = rows.length ? 20 + rows.length * 18 : 0;
    need(headH + tableH + 34);
    rule(y);
    if (f.value) {
      let s = 25;
      while (s > 12 && width(f.value, s, "bold") > numberW - 6) s -= 1;
      (f.marked ? marked : text)(f.value, M, y + 33, { size: s, weight: "bold" });
    }
    lines.forEach((line, i) => text(line, x, y + 24 + i * 16, { size: 11.5 }));
    y += headH;
    if (rows.length) {
      const cols = proofColumns(names, f.columns);
      const involved = new Set(f.columns.length < cols.length ? f.columns : []);
      const cw = W / cols.length;
      cols.forEach((c, i) => involved.has(c) && box(M + i * cw, y, cw, tableH, MARKER_TINT));
      // 604.9 under 1,040.01 looks like a slip: a column with decimals shows two for every number.
      const places = Object.fromEntries(cols.map((c) => [c, rows.some((r) => Number(r[c]) % 1) ? 2 : 0]));
      const cell = (value, i, base, opts) => {
        const right = types[cols[i]] === "number";
        text(clip(value, cw - 12, 9, opts.weight), right ? M + (i + 1) * cw - 6 : M + i * cw + 6, base, { size: 9, align: right ? "right" : "left", ...opts });
      };
      cols.forEach((c, i) => cell(prettyName(c), i, y + 13.5, { weight: "bold", color: SOFT }));
      rule(y + 20, FAINT);
      rows.forEach((row, r) => {
        const top = y + 20 + r * 18;
        cols.forEach((c, i) => {
          const v = row[c];
          const shown =
            v === null || v === undefined || v === "" ? "blank"
              : types[c] === "number" ? Number(v).toLocaleString(undefined, { minimumFractionDigits: places[c], maximumFractionDigits: 2 })
                : types[c] === "date" ? fmtDate(v) : v;
          cell(shown, i, top + 12.5, { color: shown === "blank" ? FAINT : INK });
        });
        rule(top + 18);
      });
      y += tableH;
      if (f.rowIds.length > rows.length) {
        text(`The first ${rows.length} matching rows. Open the file in Rowmira to see more.`, M, y + 14, { size: 8.5, color: FAINT });
        y += 14;
      }
    }
    y += 30;
  });

  // ---- Footers, once the page count is known ----
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p);
    text(CAPTION, M, PAGE_H - 32, { size: 8.5, color: FAINT });
    if (pages > 1) text(`Page ${p} of ${pages}`, M + W, PAGE_H - 32, { size: 8.5, color: FAINT, align: "right" });
  }

  const file =
    name
      .trim()
      .replace(/[^\p{L}\p{M}\p{N}.-]+/gu, "_")
      .slice(0, 80) || "rowmira";
  doc.save(`${file}_report.pdf`);
}
