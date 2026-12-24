import { prettyName } from "./format";

const MONEY = /amount|revenue|sales|total|income|profit|price|paid|cost|value/i;

/** What to look into next, worked out from the findings. Every question here is one the
 *  app can answer, and `open` says where:
 *    { proof: insightId }   the rows behind a finding
 *    { compare: {...} }     Compare, already set up
 *    { fix: true }          the clean-up window */
export function nextSteps(report, columns = []) {
  const steps = [];
  const add = (icon, question, action, open) => steps.push({ icon, question, action, open });
  const found = (report?.insights ?? []).filter((i) => !i.is_limitation && i.category !== "top_insights");
  const numbers = report?.insights?.find((i) => i.id === "executive_summary")?.supporting_metrics?.numeric_columns ?? [];
  const money = numbers.find((n) => MONEY.test(n));

  for (const { id, supporting_metrics: m = {} } of found) {
    if (id === "what_changed" && m.dimension) {
      add("compare", `How did each ${prettyName(m.dimension)} change in the second half?`, "Compare them", {
        compare: { mode: "time", dateColumn: m.date_column, breakdown: m.dimension },
      });
    } else if (id.startsWith("anomaly_") && m.outlier_count > 0) {
      add("sort", m.outlier_count === 1
        ? `Is the odd ${prettyName(m.column)} value a mistake?`
        : `Are the ${m.outlier_count} odd ${prettyName(m.column)} values mistakes?`, "See the rows", { proof: id });
    } else if (id.startsWith("concentration_") && m.runner_up) {
      add("compare", money
        ? `Is the total ${prettyName(money)} higher for ${m.dominant_value} than for ${m.runner_up}?`
        : `How does ${m.dominant_value} compare with ${m.runner_up}?`, "Compare them", {
        compare: { mode: "filter", column: m.column, baseline: m.runner_up, current: m.dominant_value, metric: money },
      });
    } else if (id === "time_pattern" && m.busiest_weekday) {
      add("date", `What happens on a ${m.busiest_weekday}?`, "See the rows", { proof: id });
    } else if (id.startsWith("correlation") && /moderate|strong/.test(m.strength) && m.pair) {
      add("table", `When ${prettyName(m.pair[0])} goes up, does ${prettyName(m.pair[1])} ${m.pearson_r < 0 ? "go down" : "go up too"}?`, "See the rows", { proof: id });
    } else if (id === "missing_data" && m.worst_column) {
      add("evidence", `Which rows have no ${prettyName(m.worst_column)}?`, "Fix it", { fix: true });
    }
  }
  const repeats = report?.data_quality?.duplicate_rows ?? 0;
  if (repeats > 0) add("copy", repeats === 1 ? "Should the repeated row be removed?" : `Should the ${repeats} repeated rows be removed?`, "Fix it", { fix: true });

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
