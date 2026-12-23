// Builds the PDF report in the browser: the findings, the current chart, the
// rows that prove each finding, and what's in every column. Text is real text
// (selectable, searchable), set in the app's own typeface.

import { deriveTakeaways, cleanTitle } from "../components/keyTakeaways";
import { findingFigure } from "../components/FindingFigure";
import { renderChartToCanvas, CAPTION } from "./chartExport";
import * as format from "./format";
import { day, num, sayFinding, WORDS } from "./lang";
import regularUrl from "../assets/fonts/Geist-Regular.ttf?url";
import semiboldUrl from "../assets/fonts/Geist-SemiBold.ttf?url";

const INK = "#071c26";
const SOFT = "#47606b";
const FAINT = "#6f858f";
const LINE = "#d9e3e6";
const TEAL = "#0f9f8c";
const MARKER = "#ffd84d";

const PAGE_W = 595.28; // A4, in points
const PAGE_H = 841.89;
const M = 48;
const W = PAGE_W - M * 2;
const BOTTOM = PAGE_H - 62; // content stops here; the footer sits below

const PROOF_ROWS = 5;
const PROOF_COLUMNS = 6;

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
  doc.setFillColor(TEAL);
  doc.circle(x + 80 * u, y + 33 * u, 16 * u, "F");
}

const formats = (lang) =>
  lang === "en" ? format : { fmtNumber: (v) => num(v, lang, 2), fmtDate: (v) => day(v, lang) };

function describe(col, lang) {
  const { fmtDate, fmtNumber } = formats(lang);
  const t = WORDS[lang];
  if (col.type === "number") return t.numbers(fmtNumber(col.min), fmtNumber(col.max), fmtNumber(col.avg));
  if (col.type === "date") return t.range(fmtDate(col.min), fmtDate(col.max));
  return t.distinct(col.distinct);
}

/** The headline findings with their big number and the rows behind them. */
export function reportFindings(insights, lang = "en") {
  const byId = Object.fromEntries((insights?.insights ?? []).map((i) => [i.id, i]));
  return deriveTakeaways(insights).map((t) => {
    const full = byId[`top_insight_${t.rank}`] ?? byId[t.source_insight];
    const figure = findingFigure(full?.supporting_metrics, lang);
    const said = sayFinding(full?.supporting_metrics, t.text, lang);
    return {
      text: said,
      value: figure?.value ?? null,
      marked: !!figure?.marked,
      // The short title is English, so other languages use their first sentence.
      title: said !== t.text ? said.replace(/([।]).*$/su, "$1") : cleanTitle(full?.title) || t.text,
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

/**
 * Generate and download the PDF report.
 * @param {object} args
 * @param {string} args.datasetName
 * @param {object} args.summary  { total_rows, total_columns, columns }
 * @param {object|null} args.insights  the insights report, or null if it didn't load
 * @param {object} args.chartConfig  { type, data, title, meta }
 * @param {string} [args.lang]  the language of everything Rowmira writes in it
 * @param {(ids: number[]) => Promise<{data: object[]}>} args.getRows
 */
export async function downloadReport({ datasetName, summary, insights, chartConfig, getRows, lang = "en" }) {
  const { fmtDate, fmtNumber } = formats(lang);
  const t = WORDS[lang];
  const findings = reportFindings(insights, lang);
  // Lazily loaded so jsPDF stays out of the main bundle.
  const [{ jsPDF }, regular, semibold, proofs] = await Promise.all([
    import("jspdf"),
    fontBase64(regularUrl),
    fontBase64(semiboldUrl),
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
  doc.setProperties({ title: `${datasetName} report`, creator: "Rowmira" });
  const { text, width, clip, wrap } = typesetter(doc);

  const rule = (y, color = LINE, weight = 0.6) => {
    doc.setDrawColor(color);
    doc.setLineWidth(weight);
    doc.line(M, y, M + W, y);
  };

  // ---- Page 1: what this file says ----
  drawLogo(doc, M, 40, 17);
  text("Rowmira", M + 22, 53.5, { size: 13, weight: "bold" });
  const today = new Date().toLocaleDateString(lang === "en" ? undefined : `${lang}-IN`, { day: "numeric", month: "long", year: "numeric" });
  text(today, M + W, 53, { color: SOFT, align: "right" });

  let y = 104;
  for (const line of wrap(datasetName, W, 26, "bold", 2)) {
    text(line, M, y, { size: 26, weight: "bold" });
    y += 30;
  }
  y -= 11;
  const dateCol = summary.columns.find((c) => c.type === "date" && c.min && c.max);
  const size = `${t.rows(summary.total_rows)}, ${t.columns(summary.total_columns)}`;
  text(clip(dateCol ? `${size}, ${t.span(fmtDate(dateCol.min), fmtDate(dateCol.max))}` : size, W, 10.5), M, y, { size: 10.5, color: SOFT });
  y += 26;

  const numberW = 138;
  for (const f of findings) {
    rule(y);
    const x = f.value ? M + numberW + 14 : M;
    const lines = wrap(f.text, M + W - x, 11, "normal", 4);
    if (f.value) {
      let s = 25;
      while (s > 12 && width(f.value, s, "bold") > numberW - 6) s -= 1;
      if (f.marked) {
        doc.setFillColor(MARKER);
        doc.rect(M - 3, y + 33 - s * 0.42, width(f.value, s, "bold") + 6, s * 0.52, "F");
      }
      text(f.value, M, y + 33, { size: s, weight: "bold" });
    }
    lines.forEach((line, i) => text(line, x, y + 24 + i * 15.5, { size: 11 }));
    y += Math.max(54, 24 + lines.length * 15.5 + 7);
  }
  if (!findings.length) {
    rule(y);
    text(
      insights ? t.nothing : t.failed,
      M, y + 24, { size: 11, color: SOFT }
    );
    y += 42;
  }
  rule(y);

  y += 34;
  text(clip(chartConfig.title || "Chart", W, 13, "bold"), M, y, { size: 13, weight: "bold" });
  y += 14;
  const horizontal = chartConfig.meta?.chartType === "category_counts";
  const bars = chartConfig.data?.labels?.length ?? 0;
  const room = BOTTOM - y;
  const chartH = Math.max(150, Math.min(room, horizontal ? bars * 24 + 34 : 290));
  const canvas = await renderChartToCanvas({ ...chartConfig, bare: true, horizontal, scale: 3, width: W, height: chartH });
  doc.addImage(canvas.toDataURL("image/png"), "PNG", M, y, W, chartH, undefined, "FAST");

  // ---- Next pages: the proof, then the columns ----
  let started = false;
  const need = (h) => {
    if (!started || y + h > BOTTOM) {
      doc.addPage();
      started = true;
      y = 62;
    }
  };
  const section = (title, note, h) => {
    need(h);
    text(title, M, y, { size: 17, weight: "bold" });
    if (note) text(note, M, y + 18, { size: 10, color: SOFT });
    y += note ? 44 : 28;
  };

  const types = Object.fromEntries(summary.columns.map((c) => [c.name, c.type]));
  const names = summary.columns.map((c) => c.name);
  const proven = findings.map((f, i) => ({ ...f, rows: proofs[i] })).filter((f) => f.rows.length);
  if (proven.length) {
    section(t.proof, t.proofNote, 200);
    for (const f of proven) {
      const cols = proofColumns(names, f.columns);
      const involved = new Set(f.columns.length < cols.length ? f.columns : []);
      const cw = W / cols.length;
      need(48 + f.rows.length * 18 + 20);
      text(clip(f.title, W, 11.5, "bold"), M, y, { size: 11.5, weight: "bold" });
      y += 10;
      const tableH = 20 + f.rows.length * 18;
      doc.setFillColor("#e9f6f4");
      cols.forEach((c, i) => involved.has(c) && doc.rect(M + i * cw, y, cw, tableH, "F"));
      const cell = (value, i, base, opts) => {
        const right = types[cols[i]] === "number";
        text(clip(value, cw - 12, 9, opts.weight), right ? M + (i + 1) * cw - 6 : M + i * cw + 6, base, { size: 9, align: right ? "right" : "left", ...opts });
      };
      cols.forEach((c, i) => cell(c, i, y + 13.5, { weight: "bold", color: SOFT }));
      rule(y + 20, FAINT);
      f.rows.forEach((row, r) => {
        const top = y + 20 + r * 18;
        cols.forEach((c, i) => {
          const v = row[c];
          const shown =
            v === null || v === undefined || v === "" ? t.blank
              : types[c] === "number" ? fmtNumber(v)
                : types[c] === "date" ? fmtDate(v) : v;
          cell(shown, i, top + 12.5, { color: shown === t.blank ? FAINT : INK });
        });
        rule(top + 18);
      });
      y += tableH;
      const more = f.rowIds.length > f.rows.length;
      if (more) text(t.first(f.rows.length), M, y + 14, { size: 8.5, color: FAINT });
      y += more ? 44 : 32;
    }
    y += 6;
  }

  section(t.each, null, 28 + Math.min(summary.columns.length, 4) * 20);
  for (const col of summary.columns) {
    need(20);
    text(clip(col.name, 170, 10, "bold"), M, y + 4, { size: 10, weight: "bold" });
    text(t.types[col.type] ?? col.type, M + 184, y + 4, { size: 10, color: SOFT });
    text(clip(describe(col, lang), W - 244, 10), M + W, y + 4, { size: 10, align: "right" });
    rule(y + 11);
    y += 20;
  }

  // ---- Footers, once the page count is known ----
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p);
    text(CAPTION, M, PAGE_H - 32, { size: 8.5, color: FAINT });
    text(t.page(p, pages), M + W, PAGE_H - 32, { size: 8.5, color: FAINT, align: "right" });
  }

  const file =
    (datasetName || "rowmira")
      .trim()
      .replace(/\.[^.]+$/, "")
      .replace(/[^\p{L}\p{M}\p{N}.-]+/gu, "_")
      .slice(0, 80) || "rowmira";
  doc.save(`${file}_report.pdf`);
}
