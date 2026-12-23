import { describe, expect, it } from "vitest";
import { cleanTitle, deriveTakeaways, groupInsights, splitTakeaway } from "../src/components/keyTakeaways";

const insight = (id, category, metrics = {}) => ({ id, category, supporting_metrics: metrics, explanation: `${id}. More.` });

describe("findings", () => {
  it("shows a promoted finding once", () => {
    const groups = groupInsights([
      insight("top_insight_1", "top_insights", { source_insight: "anomaly_revenue" }),
      insight("anomaly_revenue", "anomalies"),
      insight("trend", "hidden_patterns"),
    ]);
    expect(groups.top_insights).toHaveLength(1);
    expect(groups.anomalies).toBeUndefined();
    expect(groups.hidden_patterns).toHaveLength(1);
  });
  it("removes the rank from titles", () => {
    expect(cleanTitle("#3: 1 outlier row in revenue")).toBe("1 outlier row in revenue");
  });
  it("splits off only a trailing technical aside", () => {
    expect(splitTakeaway("Up (2 of 3) lately (R² 0.4)")).toEqual({ main: "Up (2 of 3) lately", aside: "(R² 0.4)" });
  });
  it("falls back to top insights for old reports with no digest", () => {
    expect(deriveTakeaways({ insights: [insight("top_insight_1", "top_insights")] })[0].text).toBe("top_insight_1.");
  });
});
