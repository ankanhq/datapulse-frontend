// What somebody pasted: cells copied out of a spreadsheet, plain CSV, or a link.

const PREVIEW_ROWS = 5;
const DELIMITERS = ["\t", ",", ";", "|"];
const COUNT_LIMIT = 2_000_000; // characters; longer than this, counting would freeze a phone

/** Split delimited text into rows of cells. Quotes work the way Excel copies them. */
function split(text, delimiter, most = Infinity) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length && rows.length < most; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i += 1; }
      else quoted = false;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (ch !== "\r") cell += ch;
  }
  if ((cell || row.length) && rows.length < most) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

function delimiterOf(text) {
  const head = text.slice(0, 20_000);
  const width = (d) => {
    const rows = split(head, d, 6);
    return rows.length ? Math.min(...rows.slice(0, 5).map((r) => r.length)) : 0;
  };
  if (width("\t") > 1) return "\t"; // cells copied from a spreadsheet, commas and all
  return DELIMITERS.map((d) => [d, width(d)]).sort((a, b) => b[1] - a[1])[0][0];
}

/** Numbers, money and dates are things people have in rows, not names of columns. */
const looksLikeData = (cell) => /\d/.test(cell) && /^[\s\d.,:/%()+\-₹$€£¥]+$/.test(cell);

/** Column names, the first rows and the count, or null when it isn't a table. */
export function readPaste(text) {
  const clean = String(text || "").replace(/^\uFEFF/, "");
  if (!clean.trim()) return null;
  const delimiter = delimiterOf(clean);
  const small = clean.length <= COUNT_LIMIT;
  const rows = split(clean, delimiter, small ? Infinity : PREVIEW_ROWS + 1);
  if (rows.length < 2) return null;
  const width = Math.max(...rows.slice(0, PREVIEW_ROWS + 1).map((r) => r.length));
  const first = rows[0];
  return {
    delimiter,
    names: Array.from({ length: width }, (_, i) => (first[i] || "").trim()),
    rows: rows.slice(1, PREVIEW_ROWS + 1).map((r) => Array.from({ length: width }, (_, i) => r[i] ?? "")),
    count: small ? rows.length - 1 : null,
    noNames: first.some((c) => looksLikeData(c.trim())),
  };
}

/** The same text with made-up column names on top, for rows copied without any. */
export function addNames(text, { delimiter, names }) {
  return `${names.map((_, i) => `Column ${i + 1}`).join(delimiter)}\n${text}`;
}

/** The Google Sheet link in a piece of text, or "". */
export const sheetLinkIn = (text) =>
  /https:\/\/docs\.google\.com\/spreadsheets\/[^\s"'<>]+/i.exec(String(text || ""))?.[0] ?? "";

/** What to say about a link while it is being typed. */
export function linkKind(url) {
  const u = url.trim();
  if (!u) return "empty";
  if (sheetLinkIn(u) === u) return "sheet";
  if (/^https?:\/\/[^\s/]+\.[^\s]+/i.test(u)) return "other";
  return "bad";
}
