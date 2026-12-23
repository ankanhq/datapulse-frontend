import { describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/chartExport", () => ({ renderChartToCanvas: vi.fn(), CAPTION: "" }));
const { proofColumns, reportFindings } = await import("../src/lib/reportExport");

describe("PDF report", () => {
  it("always shows the columns a finding is about, in file order", () => {
    const all = ["a", "b", "c", "d", "e", "f", "g", "h"];
    expect(proofColumns(all, ["h"])).toEqual(["a", "b", "c", "d", "e", "h"]);
    expect(proofColumns(["a", "b"], ["b", "gone"])).toEqual(["a", "b"]);
  });

  it("pairs each finding with its number and its rows", () => {
    const [f] = reportFindings({
      key_takeaways: [{ rank: 1, source_insight: "anomaly_revenue", text: "One value is far out." }],
      insights: [{
        id: "top_insight_1", title: "#1: 1 outlier row in revenue", evidence_rows: [2031], evidence_columns: ["revenue"],
        supporting_metrics: { outlier_count: 1, max_outlier: 500000 },
      }],
    });
    expect(f).toMatchObject({ marked: true, title: "1 outlier row in revenue", rowIds: [2031], columns: ["revenue"] });
    expect(f.value.replace(/\D/g, "")).toBe("500000");
  });

  it("copes when the findings didn't load", () => {
    expect(reportFindings(null)).toEqual([]);
  });
});
