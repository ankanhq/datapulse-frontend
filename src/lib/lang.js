import { useSyncExternalStore } from "react";
import { prettyName } from "./format";

// The findings, the PDF and the Monday email in the owner's language. The rest
// of the app is still English. Every sentence is written here once and filled
// with the numbers the server already sent, so there is no translation service.
// Column, shop and product names stay as they were typed.

/** What people can choose. A language goes in only after someone who speaks it
 *  has read its sentences. Keep in step with LANGUAGES in the API's weekly.py. */
export const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "bn", label: "বাংলা" },
];

const KEY = "rowmira-lang";
const listeners = new Set();
let chosen = "en";
try {
  chosen = localStorage.getItem(KEY) || "en";
} catch {
  /* storage blocked: English until they choose */
}
const current = () => (LANGUAGES.some((l) => l.value === chosen) ? chosen : "en");

export function setLang(value) {
  chosen = value;
  try {
    localStorage.setItem(KEY, value);
  } catch {
    /* the choice lasts for this visit */
  }
  listeners.forEach((fn) => fn());
}

export function useLang() {
  return useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, current);
}

const LOCALE = { bn: "bn-IN", hi: "hi-IN" }; // en: the reader's own

/** The same rounding as the server's sentences: no decimals on big numbers. */
export function num(v, lang, digits) {
  const n = Number(v);
  const auto = Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 1 || n === 0 ? 2 : 4;
  return n.toLocaleString(LOCALE[lang], { maximumFractionDigits: digits ?? auto });
}

export function day(value, lang) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ""));
  if (!m) return String(value ?? "");
  return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString(LOCALE[lang], { day: "numeric", month: "short", year: "numeric" });
}

const WEEKDAYS = {
  bn: { Monday: "সোমবার", Tuesday: "মঙ্গলবার", Wednesday: "বুধবার", Thursday: "বৃহস্পতিবার", Friday: "শুক্রবার", Saturday: "শনিবার", Sunday: "রবিবার" },
  hi: { Monday: "सोमवार", Tuesday: "मंगलवार", Wednesday: "बुधवार", Thursday: "गुरुवार", Friday: "शुक्रवार", Saturday: "शनिवार", Sunday: "रविवार" },
};

// Each takes the finding's numbers, already formatted.
const SAY = {
  bn: {
    blank: (m) => `“${m.col}” কলামে ${m.pct}% ঘর ফাঁকা। তাই এই কলামের হিসাবে পুরোপুরি ভরসা করা যায় না।`,
    group: (m) => `“${m.col}” কলামে সবচেয়ে বেশি আছে “${m.value}”: মোট ${m.total}টি সারির মধ্যে ${m.count}টি, অর্থাৎ ${m.pct}%।`,
    rising: (m) => `সময়ের সঙ্গে দৈনিক এন্ট্রি বাড়ছে। প্রথম দিনে ছিল ${m.from}টি, শেষ দিনে ${m.to}টি।`,
    falling: (m) => `সময়ের সঙ্গে দৈনিক এন্ট্রি কমছে। প্রথম দিনে ছিল ${m.from}টি, শেষ দিনে ${m.to}টি।`,
    flat: (m) => `দৈনিক এন্ট্রি মোটামুটি একই আছে। প্রথম দিনে ছিল ${m.from}টি, শেষ দিনে ${m.to}টি।`,
    busiest: (m) => `সবচেয়ে বেশি ব্যস্ত দিন ${m.day}। সব এন্ট্রির প্রায় ${m.pct}% এই দিনে।`,
    together: (m) => `“${m.a}” বাড়লে সাধারণত “${m.b}” কলামের সংখ্যাও বাড়ে।`,
    opposite: (m) => `“${m.a}” বাড়লে সাধারণত “${m.b}” কলামের সংখ্যা কমে।`,
    odd: (m) => `“${m.col}” কলামে একটি সংখ্যা বাকিগুলোর থেকে অনেক আলাদা: ${m.from}। সাধারণত সংখ্যাগুলো ${m.lo} থেকে ${m.hi}।`,
    odds: (m) => `“${m.col}” কলামে ${m.n}টি সংখ্যা বাকিগুলোর থেকে অনেক আলাদা: ${m.from} থেকে ${m.to}। সাধারণত সংখ্যাগুলো ${m.lo} থেকে ${m.hi}।`,
    moverUp: (m) => `“${m.col}” কলামে সবচেয়ে বেশি বদলেছে “${m.value}”। সারির সংখ্যা ${m.from} থেকে বেড়ে ${m.to} হয়েছে।`,
    moverDown: (m) => `“${m.col}” কলামে সবচেয়ে বেশি বদলেছে “${m.value}”। সারির সংখ্যা ${m.from} থেকে কমে ${m.to} হয়েছে।`,
    more: (m) => `প্রথম অর্ধেকের তুলনায় পরের অর্ধেক সময়ে এন্ট্রি বেড়েছে: ${m.from} থেকে ${m.to}।`,
    less: (m) => `প্রথম অর্ধেকের তুলনায় পরের অর্ধেক সময়ে এন্ট্রি কমেছে: ${m.from} থেকে ${m.to}।`,
  },
  hi: {
    blank: (m) => `“${m.col}” कॉलम में ${m.pct}% खाने खाली हैं। इसलिए इस कॉलम के हिसाब पर पूरा भरोसा नहीं किया जा सकता।`,
    group: (m) => `“${m.col}” कॉलम में सबसे ज़्यादा “${m.value}” है: कुल ${m.total} पंक्तियों में से ${m.count}, यानी ${m.pct}%।`,
    rising: (m) => `समय के साथ रोज़ की एंट्री बढ़ रही हैं। पहले दिन ${m.from} थीं, आख़िरी दिन ${m.to}।`,
    falling: (m) => `समय के साथ रोज़ की एंट्री घट रही हैं। पहले दिन ${m.from} थीं, आख़िरी दिन ${m.to}।`,
    flat: (m) => `रोज़ की एंट्री लगभग एक जैसी हैं। पहले दिन ${m.from} थीं, आख़िरी दिन ${m.to}।`,
    busiest: (m) => `सबसे व्यस्त दिन ${m.day} है। लगभग ${m.pct}% एंट्री इसी दिन की हैं।`,
    together: (m) => `“${m.a}” बढ़ने पर आमतौर पर “${m.b}” कॉलम की संख्या भी बढ़ती है।`,
    opposite: (m) => `“${m.a}” बढ़ने पर आमतौर पर “${m.b}” कॉलम की संख्या घटती है।`,
    odd: (m) => `“${m.col}” कॉलम में एक संख्या बाकी से बहुत अलग है: ${m.from}। आमतौर पर संख्याएँ ${m.lo} से ${m.hi} के बीच हैं।`,
    odds: (m) => `“${m.col}” कॉलम में ${m.n} संख्याएँ बाकी से बहुत अलग हैं: ${m.from} से ${m.to}। आमतौर पर संख्याएँ ${m.lo} से ${m.hi} के बीच हैं।`,
    moverUp: (m) => `“${m.col}” कॉलम में सबसे ज़्यादा बदलाव “${m.value}” में हुआ। पंक्तियों की संख्या ${m.from} से बढ़कर ${m.to} हो गई।`,
    moverDown: (m) => `“${m.col}” कॉलम में सबसे ज़्यादा बदलाव “${m.value}” में हुआ। पंक्तियों की संख्या ${m.from} से घटकर ${m.to} हो गई।`,
    more: (m) => `पहले आधे समय के मुकाबले बाद के आधे समय में एंट्री बढ़ी हैं: ${m.from} से ${m.to}।`,
    less: (m) => `पहले आधे समय के मुकाबले बाद के आधे समय में एंट्री घटी हैं: ${m.from} से ${m.to}।`,
  },
};

/** A headline finding in `lang`, from its numbers. Falls back to the server's
 *  English sentence for anything it doesn't know. */
export function sayFinding(metrics, english, lang) {
  const say = SAY[lang];
  const m = metrics;
  if (!say || !m) return english;
  const n = (v, digits) => num(v, lang, digits);
  const has = (...keys) => keys.every((k) => m[k] !== null && m[k] !== undefined);

  if (has("busiest_weekday", "busiest_weekday_pct") && WEEKDAYS[lang][m.busiest_weekday]) {
    return say.busiest({ day: WEEKDAYS[lang][m.busiest_weekday], pct: n(m.busiest_weekday_pct, 0) });
  }
  const top = Array.isArray(m.top_movers) ? m.top_movers[0] : null;
  if (top?.label && has("dimension") && top.first_half !== top.second_half) {
    const parts = { col: prettyName(m.dimension), value: top.label, from: n(top.first_half), to: n(top.second_half) };
    return top.second_half > top.first_half ? say.moverUp(parts) : say.moverDown(parts);
  }
  if (has("first_half_rows", "second_half_rows") && !m.top_movers && m.first_half_rows !== m.second_half_rows) {
    const parts = { from: n(m.first_half_rows), to: n(m.second_half_rows) };
    return m.second_half_rows > m.first_half_rows ? say.more(parts) : say.less(parts);
  }
  if (has("outlier_count", "min_outlier", "max_outlier", "q1", "q3", "column")) {
    const parts = { col: prettyName(m.column), n: n(m.outlier_count), from: n(m.min_outlier), to: n(m.max_outlier), lo: n(m.q1), hi: n(m.q3) };
    return m.outlier_count === 1 ? say.odd(parts) : say.odds(parts);
  }
  if (has("worst_column", "worst_missing_pct")) {
    return say.blank({ col: prettyName(m.worst_column), pct: n(m.worst_missing_pct, 0) });
  }
  if (has("pearson_r") && Array.isArray(m.pair) && !m.all_clear) {
    const parts = { a: prettyName(m.pair[0]), b: prettyName(m.pair[1]) };
    return m.pearson_r >= 0 ? say.together(parts) : say.opposite(parts);
  }
  if (has("share_pct", "dominant_value", "column", "count", "total")) {
    return say.group({ col: prettyName(m.column), value: m.dominant_value, count: n(m.count), total: n(m.total), pct: n(m.share_pct, 0) });
  }
  if (has("direction", "first_bucket_count", "last_bucket_count")) {
    const how = { increasing: "rising", decreasing: "falling", flat: "flat" }[m.direction];
    if (how) return say[how]({ from: n(m.first_bucket_count), to: n(m.last_bucket_count) });
  }
  return english;
}

const plural = (n, word) => `${num(n, "en")} ${word}${n === 1 ? "" : "s"}`;

/** The fixed words around the findings, on screen and in the PDF. */
export const WORDS = {
  en: {
    seeRows: "See the rows",
    linked: "Linked",
    blankShare: (pct) => `${pct}% blank`,
    rows: (n) => plural(n, "row"),
    columns: (n) => plural(n, "column"),
    span: (a, b) => `from ${a} to ${b}`,
    range: (a, b) => `${a} to ${b}`,
    numbers: (a, b, avg) => `${a} to ${b}, average ${avg}`,
    distinct: (n) => plural(n, "different value"),
    nothing: "Nothing in this file is strong enough to call out.",
    failed: "The findings couldn't be loaded for this report.",
    proof: "The rows behind each finding",
    proofNote: "Taken straight from your file. Shaded columns are the ones the finding is about.",
    first: (n) => `The first ${n} matching rows. Open the file in Rowmira to see more.`,
    blank: "blank",
    each: "What's in each column",
    types: { number: "Number", date: "Date", text: "Text" },
    page: (p, all) => `Page ${p} of ${all}`,
  },
  bn: {
    seeRows: "সারিগুলো দেখুন",
    linked: "একসঙ্গে",
    blankShare: (pct) => `${pct}% ফাঁকা`,
    rows: (n) => `${num(n, "bn")}টি সারি`,
    columns: (n) => `${num(n, "bn")}টি কলাম`,
    span: (a, b) => `${a} থেকে ${b}`,
    range: (a, b) => `${a} থেকে ${b}`,
    numbers: (a, b, avg) => `${a} থেকে ${b}, গড় ${avg}`,
    distinct: (n) => `${num(n, "bn")}টি আলাদা মান`,
    nothing: "এই ফাইলে আলাদা করে বলার মতো কিছু পাওয়া যায়নি।",
    failed: "এই রিপোর্টের জন্য ফলাফল লোড করা যায়নি।",
    proof: "প্রতিটি তথ্যের পেছনের সারি",
    proofNote: "সরাসরি আপনার ফাইল থেকে নেওয়া। রঙ করা কলামগুলো নিয়েই তথ্যটি।",
    first: (n) => `প্রথম ${num(n, "bn")}টি সারি। আরও দেখতে Rowmira-তে ফাইলটি খুলুন।`,
    blank: "ফাঁকা",
    each: "কোন কলামে কী আছে",
    types: { number: "সংখ্যা", date: "তারিখ", text: "লেখা" },
    page: (p, all) => `পৃষ্ঠা ${num(p, "bn")} / ${num(all, "bn")}`,
  },
  hi: {
    seeRows: "पंक्तियाँ देखें",
    linked: "साथ-साथ",
    blankShare: (pct) => `${pct}% खाली`,
    rows: (n) => `${num(n, "hi")} पंक्तियाँ`,
    columns: (n) => `${num(n, "hi")} कॉलम`,
    span: (a, b) => `${a} से ${b}`,
    range: (a, b) => `${a} से ${b}`,
    numbers: (a, b, avg) => `${a} से ${b}, औसत ${avg}`,
    distinct: (n) => `${num(n, "hi")} अलग-अलग मान`,
    nothing: "इस फ़ाइल में अलग से बताने लायक कुछ नहीं मिला।",
    failed: "इस रिपोर्ट के लिए नतीजे लोड नहीं हो पाए।",
    proof: "हर जानकारी के पीछे की पंक्तियाँ",
    proofNote: "सीधे आपकी फ़ाइल से ली गई हैं। रंगे हुए कॉलम वे हैं जिनके बारे में जानकारी है।",
    first: (n) => `पहली ${num(n, "hi")} पंक्तियाँ। और देखने के लिए Rowmira में फ़ाइल खोलें।`,
    blank: "खाली",
    each: "किस कॉलम में क्या है",
    types: { number: "संख्या", date: "तारीख़", text: "टेक्स्ट" },
    page: (p, all) => `पेज ${num(p, "hi")} / ${num(all, "hi")}`,
  },
};

const PER = {
  bn: { hour: "প্রতি ঘণ্টায়", day: "প্রতিদিন", week: "প্রতি সপ্তাহে", month: "প্রতি মাসে", year: "প্রতি বছর" },
  hi: { hour: "हर घंटे", day: "हर दिन", week: "हर हफ़्ते", month: "हर महीने", year: "हर साल" },
};
const CHART = {
  bn: { count: "সারির সংখ্যা", sum: "মোট", avg: "গড়", by: (c) => `“${c}” অনুযায়ী`, rowsBy: (c) => `“${c}” অনুযায়ী সারির সংখ্যা`, spread: (c) => `“${c}” কলামের সংখ্যাগুলো কেমন ছড়িয়ে আছে` },
  hi: { count: "पंक्तियों की संख्या", sum: "कुल", avg: "औसत", by: (c) => `“${c}” के हिसाब से`, rowsBy: (c) => `“${c}” के हिसाब से पंक्तियाँ`, spread: (c) => `“${c}” की संख्याएँ कैसे फैली हैं` },
};

/** The chart's own title in the PDF. `english` is used for English. */
export function chartTitle({ chartType, column, agg, yColumn, interval, splitBy }, english, lang) {
  const t = CHART[lang];
  if (!t) return english;
  if (chartType === "numeric_histogram") return t.spread(prettyName(column));
  if (chartType !== "time_series") return t.rowsBy(prettyName(column));
  const what = agg === "count" ? t.count : `${t[agg]} ${prettyName(yColumn)}`;
  return [PER[lang][interval], what].filter(Boolean).join(" ") + (splitBy ? `, ${t.by(prettyName(splitBy))}` : "");
}
