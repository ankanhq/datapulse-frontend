import { describe, expect, it } from "vitest";
import { cleanTitle, deriveTakeaways, sortInsights, splitTakeaway } from "../src/components/keyTakeaways";

const insight = (id, category, metrics = {}) => ({ id, category, supporting_metrics: metrics, explanation: `${id}. More.` });

describe("findings", () => {
  it("shows a promoted finding once", () => {
    const sorted = sortInsights([
      insight("top_insight_1", "top_insights", { source_insight: "anomaly_revenue" }),
      insight("anomaly_revenue", "anomalies"),
      insight("trend", "hidden_patterns"),
    ]);
    expect(sorted.top.map((i) => i.id)).toEqual(["top_insight_1"]);
    expect(sorted.more.map((i) => i.id)).toEqual(["trend"]);
  });
  it("keeps checks that found nothing apart from findings", () => {
    const { more, quiet } = sortInsights([
      insight("trend", "hidden_patterns", { direction: "flat" }),
      insight("missing_data", "missing_data", { threshold_pct: 20 }),
      insight("correlation_top", "correlations", { all_clear: true }),
      insight("anomalies", "anomalies"),
      { ...insight("what_changed", "what_changed_most"), is_limitation: true },
      insight("concentration_shop", "hidden_patterns", { share_pct: 48 }),
    ]);
    expect(more.map((i) => i.id)).toEqual(["concentration_shop"]);
    expect(quiet).toHaveLength(5);
  });
  it("removes the rank from titles", () => {
    expect(cleanTitle("#3: 1 odd value in revenue")).toBe("1 odd value in revenue");
  });
  it("splits off only a trailing technical aside", () => {
    expect(splitTakeaway("Up (2 of 3) lately (R² 0.4)")).toEqual({ main: "Up (2 of 3) lately", aside: "(R² 0.4)" });
  });
  it("falls back to top insights for old reports with no digest", () => {
    expect(deriveTakeaways({ insights: [insight("top_insight_1", "top_insights")] })[0].text).toBe("top_insight_1.");
  });
});
