// Turns the first sheet of an .xlsx into CSV, in the person's own browser. The small
// server needs minutes for a large workbook; a computer or phone needs seconds. The
// file is read a piece at a time, so memory stays low. Cells come out as the server's
// own reader writes them (datapulse main.py, _xlsx_to_csv); lib/xlsxToCsv.test.js holds
// the two to the same answers.

export const canConvert = () => {
  try {
    return !!new DecompressionStream("deflate-raw");
  } catch {
    return false; // an old browser
  }
};

const NO_VALUE = new Set(["", "#N/A", "#N/A N/A", "#NA", "-1.#IND", "-1.#QNAN", "-NaN", "-nan", "1.#IND", "1.#QNAN", "<NA>",
  "N/A", "NA", "NULL", "NaN", "None", "n/a", "nan", "null",
  "#DIV/0!", "#VALUE!", "#REF!", "#NAME?", "#NUM!", "#NULL!"]);

/** The parts of a zip file: name -> { method, size, at }. */
async function listParts(file) {
  const tail = new DataView(await file.slice(Math.max(0, file.size - 66_000)).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error("not a zip");
  const size = tail.getUint32(end + 12, true), at = tail.getUint32(end + 16, true);
  const list = new DataView(await file.slice(at, at + size).arrayBuffer());
  const text = new TextDecoder(), parts = {};
  for (let i = 0; i + 46 <= list.byteLength && list.getUint32(i, true) === 0x02014b50;) {
    const name = list.getUint16(i + 28, true);
    parts[text.decode(new Uint8Array(list.buffer, i + 46, name))] = {
      method: list.getUint16(i + 10, true), size: list.getUint32(i + 20, true), at: list.getUint32(i + 42, true),
    };
    i += 46 + name + list.getUint16(i + 30, true) + list.getUint16(i + 32, true);
  }
  return parts;
}

/** Hands over a part's text piece by piece. */
async function* textOf(file, part) {
  const head = new DataView(await file.slice(part.at, part.at + 30).arrayBuffer());
  const from = part.at + 30 + head.getUint16(26, true) + head.getUint16(28, true);
  let stream = file.slice(from, from + part.size).stream();
  if (part.method === 8) stream = stream.pipeThrough(new DecompressionStream("deflate-raw"));
  else if (part.method !== 0) throw new Error("unknown compression");
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  for (let r = await reader.read(); !r.done; r = await reader.read()) yield r.value;
}

async function whole(file, part) {
  let all = "";
  for await (const piece of textOf(file, part)) all += piece;
  return all;
}

/** Hands over everything up to and including each `close` tag. */
async function* upTo(file, part, close) {
  let held = "";
  for await (const piece of textOf(file, part)) {
    held += piece;
    let from = 0;
    for (let i = held.indexOf(close); i >= 0; i = held.indexOf(close, from)) {
      yield held.slice(from, i + close.length);
      from = i + close.length;
    }
    held = held.slice(from);
  }
}

const NAMED = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
const plain = (s) => (s.includes("&") ? s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
  hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(+dec) : NAMED[name] ?? all) : s).replace(/\r\n?/g, "\n");
const attr = (tag, name) => tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`))?.slice(1).find((x) => x !== undefined);

/** The words in a run of <t> tags, without the pronunciation guides Japanese files carry. */
function wordsIn(xml) {
  let out = "";
  for (const m of xml.replace(/<rPh[\s>][\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^>]*)?(?:\/>|>([^<]*)<\/t>)/g)) out += plain(m[1] ?? "");
  return out;
}

const ELAPSED = /\[hh?\]|\[mm?\]|\[ss?\]/i;
const isDate = (format) => /(^|[^_\\])[dmhys]/i.test(format.split(";")[0].replace(/".*?"|\[(?!hh?\]|mm?\]|ss?\])[^\]]*\]/g, ""));

/** What each cell style means: 0 a number, 1 a date, 2 a length of time. */
function styleKinds(xml) {
  const formats = {};
  for (const [, tag] of xml.matchAll(/<numFmt\s([^>]*)>/g)) formats[attr(tag, "numFmtId")] = plain(attr(tag, "formatCode") ?? "");
  const cells = xml.match(/<cellXfs[\s>][\s\S]*?<\/cellXfs>/)?.[0] ?? "";
  return [...cells.matchAll(/<xf\s([^>]*)>/g)].map(([, tag]) => {
    const id = +(attr(tag, "numFmtId") ?? 0);
    const format = formats[id];
    if (format === undefined) return id === 46 ? 2 : (id >= 14 && id <= 22) || id === 45 || id === 47 ? 1 : 0;
    return !isDate(format) ? 0 : ELAPSED.test(format.split(";")[0]) ? 2 : 1;
  });
}

const two = (n) => String(n).padStart(2, "0");
const DAY = 86_400_000;

function clock(ms) {
  const rest = ms % 1000;
  return `${two(Math.floor(ms / 3_600_000))}:${two(Math.floor(ms / 60_000) % 60)}:${two(Math.floor(ms / 1000) % 60)}${rest ? `.${String(rest).padStart(3, "0")}000` : ""}`;
}

function when(serial, kind, from1904) {
  let day = Math.floor(serial);
  let ms = Math.round((serial - day) * DAY);
  if (kind === 2) {
    if (ms >= DAY) { day += 1; ms -= DAY; }
    return `${day ? `${day} day${Math.abs(day) === 1 ? "" : "s"}, ` : ""}${clock(ms).replace(/^0/, "")}`;
  }
  if (serial >= 0 && serial < 1 && ms < DAY) return clock(ms);
  if (serial > 0 && serial < 60 && !from1904) day += 1; // Excel believes in 29 February 1900
  const at = new Date((from1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)) + day * DAY + ms);
  const year = at.getUTCFullYear();
  if (!(year >= 1 && year <= 9999)) return "";
  const date = at.toISOString().slice(0, 10);
  return at.getTime() % DAY ? `${date} ${clock(((at.getTime() % DAY) + DAY) % DAY)}` : date;
}

const quoted = (s) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

function columnOf(ref) {
  let n = 0;
  for (let i = 0; i < ref.length; i += 1) {
    const c = ref.charCodeAt(i) & 0xdf;
    if (c < 65 || c > 90) break;
    n = n * 26 + c - 64;
  }
  return n - 1;
}

/** Returns a CSV Blob. Throws if the workbook is of a kind this doesn't read; the
 *  server can still have a go at those. */
export async function xlsxToCsv(file, onProgress) {
  const parts = await listParts(file);
  const book = await whole(file, parts["xl/workbook.xml"]);
  const links = await whole(file, parts["xl/_rels/workbook.xml.rels"]);
  const target = {};
  for (const [, tag] of links.matchAll(/<Relationship\s([^>]*)>/g)) target[attr(tag, "Id")] = [attr(tag, "Target"), attr(tag, "Type")];
  const place = (t) => (t.startsWith("/") ? t.slice(1) : `xl/${t}`);
  const sheets = [...book.matchAll(/<sheet\s([^>]*)>/g)].map(([, tag]) => target[attr(tag, "r:id")]).filter((t) => t?.[1].endsWith("/worksheet"));
  const sheet = parts[place(sheets[0]?.[0] ?? "")];
  if (!sheet) throw new Error("no sheet");
  const from1904 = /<workbookPr\s[^>]*date1904\s*=\s*["'](1|true)["']/.test(book);
  const kinds = parts["xl/styles.xml"] ? styleKinds(await whole(file, parts["xl/styles.xml"])) : [];

  const words = [];
  if (parts["xl/sharedStrings.xml"]) {
    for await (const item of upTo(file, parts["xl/sharedStrings.xml"], "</si>")) {
      // Empty ones are written <si/>, and there may be several before the next close.
      const at = item.lastIndexOf("<si>") >= 0 ? item.lastIndexOf("<si>") : item.lastIndexOf("<si ");
      for (const _ of item.slice(0, at).matchAll(/<si\s*\/>/g)) words.push("");
      words.push(wordsIn(item.slice(at)));
    }
  }

  const value = (tag, inside = "") => {
    const type = attr(tag, "t") ?? "n";
    if (type === "inlineStr") return known(wordsIn(inside));
    const raw = inside.match(/<v(?:\s[^>]*)?>([^<]*)<\/v>/)?.[1];
    if (!raw) return "";
    if (type === "s") return known(words[+raw] ?? "");
    if (type === "str") return known(plain(raw));
    if (type === "b") return +raw ? "True" : "False";
    if (type === "e") return "";
    if (type !== "n") throw new Error(`cell type ${type}`);
    const kind = kinds[+(attr(tag, "s") ?? 0)];
    const n = Number(raw);
    if (Number.isNaN(n)) return "";
    // Whole numbers past 2^53 keep the digits the file has.
    return kind ? quoted(when(n, kind, from1904)) : /^-?\d+$/.test(raw) ? raw : String(n);
  };
  const known = (s) => (NO_VALUE.has(s) ? "" : quoted(s));

  const pieces = [];
  let text = "", width = 0, last = 0, blank = 0, done = 0;
  for await (const chunk of upTo(file, sheet, "</row>")) {
    done += chunk.length;
    // An empty row is written <row r="7"/>, so one chunk can hold several.
    for (const m of chunk.matchAll(/<row(?:\s([^>]*?))?(\/>|>([\s\S]*?)<\/row>)/g)) {
      const at = +(attr(m[1] ?? "", "r") ?? last + 1);
      blank += Math.max(0, at - last - 1);
      last = at;
      const cells = [];
      let next = 0;
      for (const c of (m[3] ?? "").matchAll(/<c(?:\s([^>]*?))?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = attr(c[1] ?? "", "r");
        const col = ref ? columnOf(ref) : next;
        next = col + 1;
        const v = value(c[1] ?? "", c[2]);
        if (v !== "") cells[col] = v;
      }
      if (!cells.length) { blank += 1; continue; }
      width = Math.max(width, cells.length, 1);
      for (; blank; blank -= 1) text += `${width > 1 ? ",".repeat(width - 1) : '""'}\n`;
      cells.length = width;
      text += `${cells.join(",")}\n`;
    }
    if (text.length > 500_000) {
      pieces.push(new Blob([text]));
      text = "";
      onProgress?.(done);
    }
  }
  pieces.push(new Blob([text]));
  if (!last) throw new Error("no rows");
  return new Blob(pieces, { type: "text/csv" });
}
