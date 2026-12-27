import { countOf, fmtNumber, plainName } from "./format";

const MONEY = /amount|revenue|sales|total|income|profit|price|paid|cost|value/i;

const n = (x) => fmtNumber(x, Math.abs(x) >= 100_000 ? 0 : 2);

function moved(top) {
  if (!top) return undefined;
  const { label, first_half: a, second_half: b } = top;
  return `${label} ${b >= a ? "added" : "lost"} the most, from ${countOf(a, "row")} to ${n(b)}.`;
}

function busiest({ busiest_weekday: day, weekday_counts: counts = {} }) {
  const [next] = Object.entries(counts).filter(([d]) => d !== day).sort((a, b) => b[1] - a[1]);
  return counts[day] && next ? `It has ${countOf(counts[day], "row")}. ${next[0]} is next with ${n(next[1])}.` : undefined;
}

/** "Yes. Card is 1,046, Online is 620.": from each group's own total. */
export function answerFrom(data, { baseline, current }) {
  const of = (label) => data?.drivers?.find((d) => d.label === label)?.value;
  const a = of(baseline), b = of(current);
  if (typeof a !== "number" || typeof b !== "number") return undefined;
  return `${b > a ? "Yes" : b < a ? "No" : "They are the same"}. ${current} is ${n(b)}, ${baseline} is ${n(a)}.`;
}

/** What to look into next, worked out from the findings. Every question here is one the
 *  app can answer, and `open` says where:
 *    { proof: insightId }   the rows behind a finding
 *    { compare: {...} }     Compare, already set up
 *    { fix: true }          the clean-up window
 *  `answer` is the short answer, when the findings already hold it. */
export function nextSteps(report, columns = []) {
  const steps = [];
  const add = (icon, question, action, open, answer) => steps.push({ icon, question, action, open, answer });
  const found = (report?.insights ?? []).filter((i) => !i.is_limitation && i.category !== "top_insights");
  const numbers = report?.insights?.find((i) => i.id === "executive_summary")?.supporting_metrics?.numeric_columns ?? [];
  const money = numbers.find((n) => MONEY.test(n));

  for (const { id, supporting_metrics: m = {} } of found) {
    if (id === "what_changed" && m.dimension) {
      add("compare", `How did each ${plainName(m.dimension)} change in the second half?`, "Compare them", {
        compare: { mode: "time", dateColumn: m.date_column, breakdown: m.dimension },
      }, moved(m.top_movers?.[0]));
    } else if (id.startsWith("anomaly_") && m.outlier_count > 0) {
      add("sort", m.outlier_count === 1
        ? `Is the odd ${plainName(m.column)} value a mistake?`
        : `Are the ${m.outlier_count} odd ${plainName(m.column)} values mistakes?`, "See the rows", { proof: id },
        m.q1 === undefined ? undefined : `${m.outlier_count === 1 ? `It is ${n(m.max_outlier)}` : `They go from ${n(m.min_outlier)} to ${n(m.max_outlier)}`}. Most are between ${n(m.q1)} and ${n(m.q3)}.`);
    } else if (id.startsWith("concentration_") && m.runner_up) {
      add("compare", money
        ? `Is the total ${plainName(money).replace(/^total\s+/i, "")} higher for ${m.dominant_value} than for ${m.runner_up}?`
        : `How does ${m.dominant_value} compare with ${m.runner_up}?`, "Compare them", {
        compare: { mode: "filter", column: m.column, baseline: m.runner_up, current: m.dominant_value, metric: money },
      }, money || !m.count ? undefined : `${m.dominant_value} has ${countOf(m.count, "row")}, ${m.runner_up} has ${n(m.runner_up_count)}.`);
    } else if (id === "time_pattern" && m.busiest_weekday) {
      add("date", `What happens on a ${m.busiest_weekday}?`, "See the rows", { proof: id }, busiest(m));
    } else if (id.startsWith("correlation") && /moderate|strong/.test(m.strength) && m.pair) {
      add("table", `When ${plainName(m.pair[0])} goes up, does ${plainName(m.pair[1])} ${m.pearson_r < 0 ? "go down" : "go up too"}?`, "See the rows", { proof: id }, m.strength === "strong" ? "Yes, nearly always." : "Often, but not always.");
    } else if (id === "missing_data" && m.worst_column) {
      add("evidence", `Which rows have no ${plainName(m.worst_column)}?`, "Fix it", { fix: true }, m.worst_missing_pct ? `${n(Math.round(m.worst_missing_pct))}% of them have a blank there.` : undefined);
    }
  }
  const repeats = report?.data_quality?.duplicate_rows ?? 0;
  if (repeats > 0) add("copy", repeats === 1 ? "Should the repeated row be removed?" : `Should the ${repeats} repeated rows be removed?`, "Fix it", { fix: true }, repeats === 1 ? "One row is in the file twice." : "These rows are copies of others.");

  // Two of a kind are enough: a file with ten text columns shouldn't fill this with pairs.
  const seen = {};
  const known = (c) => !columns.length || !c || columns.some((x) => x.name === c);
  return steps
    .filter((s) => known(s.open.compare?.column) && known(s.open.compare?.breakdown))
    .filter((s) => {
      const kind = s.open.compare?.mode ?? (s.open.fix ? "fix" : s.icon);
      seen[kind] = (seen[kind] ?? 0) + 1;
      return seen[kind] <= 2;
    })
    .slice(0, 6);
}
