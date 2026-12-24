import { expect, test } from "vitest";
import { answerFrom, nextSteps } from "./nextSteps";

const finding = (id, supporting_metrics, more) => ({ id, category: "x", is_limitation: false, supporting_metrics, ...more });
const summary = finding("executive_summary", { numeric_columns: ["order", "amount"] });

test("each question opens its own answer", () => {
  const steps = nextSteps({
    insights: [summary,
      finding("concentration_shop", { column: "shop", dominant_value: "Salt Lake", runner_up: "Gariahat" }),
      finding("anomaly_amount", { column: "amount", outlier_count: 1 }),
      finding("what_changed", { dimension: "shop", date_column: "date" })],
    data_quality: { duplicate_rows: 3 },
  });
  expect(steps.map((s) => s.question)).toEqual([
    "Is the total Amount higher for Salt Lake than for Gariahat?",
    "Is the odd Amount value a mistake?",
    "How did each Shop change in the second half?",
    "Should the 3 repeated rows be removed?"]);
  expect(steps[0].open.compare).toMatchObject({ column: "shop", baseline: "Gariahat", current: "Salt Lake", metric: "amount" });
  expect(steps[1].open).toEqual({ proof: "anomaly_amount" });
  expect(steps[3].open).toEqual({ fix: true });
});

test("a link too weak to mean anything raises no question, and copies of a finding don't repeat", () => {
  expect(nextSteps({ insights: [
    finding("correlation_top", { pair: ["a", "b"], strength: "negligible", pearson_r: 0.05 }),
    finding("top_insight_1", { outlier_count: 2 }, { category: "top_insights" }),
    finding("missing_data", {}, { is_limitation: true })] })).toEqual([]);
  expect(nextSteps(undefined)).toEqual([]);
});

test("the short answer says yes only when it is yes", () => {
  const data = { drivers: [{ label: "Card", value: 1046.5 }, { label: "Online", value: 620 }, { label: "Cash", value: 1046.5 }] };
  expect(answerFrom(data, { current: "Card", baseline: "Online" })).toBe("Yes. Card is 1,046.5, Online is 620.");
  expect(answerFrom(data, { current: "Online", baseline: "Card" })).toMatch(/^No\./);
  expect(answerFrom(data, { current: "Card", baseline: "Cash" })).toMatch(/^They are the same\./);
  expect(answerFrom(data, { current: "Card", baseline: "Gone" })).toBeUndefined();
});
