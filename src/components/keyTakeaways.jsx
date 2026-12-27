// The "things that matter" digest, shared by the live dashboard (EvidenceMode)
// and shared reports (ReportView). Purely presentational: it reads the same
// numbers the backend already computed and never invents a finding.

// Split a plain-language takeaway from a single trailing technical parenthetical
// (the analyst/researcher "(slope … R²…)" clause) so the sentence reads clean and
// the stats render as a muted aside. Greedy main capture peels only the LAST
// "(...)" — and only one with no nested parens — at the very end; mid-sentence
// parentheticals like "(2,838 of 4,305)" stay in the takeaway. No trailing "(...)"
// -> the whole string is the takeaway.
export function splitTakeaway(text) {
  if (!text) return { main: "", aside: null };
  const m = text.match(/^(.*\S)\s*(\([^()]*\))\s*$/s);
  if (m) return { main: m[1], aside: m[2] };
  return { main: text, aside: null };
}

// First sentence only, so each takeaway reads as one line. Cuts at a terminator
// followed by whitespace/end (lookahead, no lookbehind — max compatibility), so
// decimals like 500000.0 (a '.' followed by a digit) are never split.
function firstSentence(text) {
  if (!text) return "";
  const s = String(text);
  const m = s.match(/^[\s\S]*?[.!?](?=\s|$)/);
  return (m ? m[0] : s).trim();
}

// Normalize a digest from a report-shaped object ({ key_takeaways?, insights? }).
// Prefer the backend's key_takeaways; fall back — for old saved reports that
// predate the field, or a response that omitted it — to the top_insights cards,
// using the plain part of each explanation truncated to its first sentence.
export function deriveTakeaways(report) {
  const backend = Array.isArray(report?.key_takeaways) ? report.key_takeaways : [];
  const clean = backend
    .filter((t) => t && typeof t.text === "string" && t.text.trim())
    .slice(0, 3)
    .map((t, i) => ({
      rank: typeof t.rank === "number" ? t.rank : i + 1,
      source_insight: t.source_insight ?? null,
      text: t.text.trim(),
    }));
  if (clean.length) return clean;

  const insights = Array.isArray(report?.insights) ? report.insights : [];
  return insights
    .filter((i) => i.category === "top_insights" && !i.is_limitation)
    .slice(0, 3)
    .map((ins, i) => {
      const m = /^top_insight_(\d+)$/.exec(ins.id || "");
      return {
        rank: m ? Number(m[1]) : i + 1,
        source_insight: ins.supporting_metrics?.source_insight ?? ins.id ?? null,
        text: firstSentence(splitTakeaway(ins.explanation).main),
      };
    })
    .filter((t) => t.text);
}

/** A check that ran and found nothing worth a card. */
function isQuiet({ id, is_limitation, supporting_metrics: m = {} }) {
  return (
    is_limitation || !!m?.all_clear || id === "anomalies" ||
    (id === "trend" && m?.direction === "flat") ||
    (id === "missing_data" && !m?.worst_column)
  );
}

/** The report in reading order: the headline findings, the other ones, and the
 *  checks that came back empty. The backend lists each headline finding twice, once
 *  ranked and once in its own section; the first is kept. */
export function sortInsights(insights = []) {
  const top = insights.filter((i) => i.category === "top_insights" && !i.is_limitation);
  const promoted = new Set(top.map((i) => i.supporting_metrics?.source_insight).filter(Boolean));
  const rest = insights.filter(
    (i) => i.category !== "top_insights" && i.category !== "executive_summary" && !promoted.has(i.id)
  );
  return { top, more: rest.filter((i) => !isQuiet(i)), quiet: rest.filter(isQuiet) };
}

/** Top insights arrive titled "#1: …"; the page order already says that. */
export const cleanTitle = (title) => {
  const t = String(title || "").replace(/^#\d+:\s*/, "");
  return t.charAt(0).toUpperCase() + t.slice(1); // a title can start with a column's name, like "units sold"
};
