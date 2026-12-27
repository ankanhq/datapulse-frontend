import { fmtNumber } from "./format";

/** The big number for a finding, or null when nothing in it makes one.
 *  `marked` means it is the odd one out, and is shown in yellow. */
export function findingValue(metrics = {}) {
  const m = metrics;
  if (Number.isFinite(m.busiest_weekday_pct)) {
    return { value: `${fmtNumber(m.busiest_weekday_pct, 0)}%` };
  }
  const top = Array.isArray(m.top_movers) ? m.top_movers[0] : null;
  if (top && Number.isFinite(top.first_half) && Number.isFinite(top.second_half)) {
    // Rows, not percent: the group that added the most rows is often not the one that grew fastest.
    const change = top.second_half - top.first_half;
    return { value: `${change > 0 ? "+" : change < 0 ? "−" : ""}${fmtNumber(Math.abs(change))} rows` };
  }
  if (Number.isFinite(m.outlier_count) && Number.isFinite(m.max_outlier)) {
    const one = m.outlier_count === 1;
    return { value: one ? fmtNumber(m.max_outlier) : `${fmtNumber(m.outlier_count)} rows`, marked: true };
  }
  if (m.worst_missing_pct > 0) {
    return { value: `${fmtNumber(m.worst_missing_pct, 0)}% blank` };
  }
  if (Number.isFinite(m.pearson_r) && !m.all_clear) {
    return { value: "Linked" };
  }
  if (Number.isFinite(m.share_pct)) {
    return { value: `${fmtNumber(m.share_pct, 0)}%` };
  }
  return null;
}
