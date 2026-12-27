import { describe, expect, it } from "vitest";
import { buildComparison } from "../src/lib/comparison";

const side = (total, groups) => ({ total, drivers: Object.entries(groups).map(([label, value]) => ({ label, value })) });

describe("comparison", () => {
  it("says what went up between two periods", () => {
    const c = buildComparison(side(100, { A: 60, B: 40 }), side(150, { A: 120, C: 30 }), "sum");
    expect(c.narrative).toBe("Total went up by 50 (+50.0%). A changed the most (+60).");
    expect(c.negatives).toEqual([{ label: "B", baseline: 40, current: 0, delta: -40 }]);
  });
  it("says higher or lower for two groups, never up or down", () => {
    const c = buildComparison(side(200, { A: 200 }), side(50, { A: 50 }), "sum", { over: false, names: ["UPI", "Cash"] });
    expect(c.narrative).toBe("Total is lower for Cash than for UPI, by 150 (-75.0%). The biggest gap is in A (-150).");
  });
  it("leaves a group with no rows out of averages", () => {
    const c = buildComparison(side(10, { A: 10, B: 900 }), side(12, { A: 12 }), "avg");
    expect(c.drivers.map((d) => d.label)).toEqual(["A"]);
  });
  it("does not call a group zero when the list was cut short", () => {
    const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`p${i}`, 5]));
    const c = buildComparison(side(150, many), side(3, { p0: 1, other: 2 }), "count");
    expect(c.drivers.some((d) => d.label === "other")).toBe(false);
  });
  it("handles nothing before, and no change", () => {
    expect(buildComparison(side(0, {}), side(5, { A: 5 }), "count").narrative).toBe("Rows went up by 5. A changed the most (+5).");
    expect(buildComparison(side(5, { A: 5 }), side(5, { A: 5 }), "count").narrative).toBe("Rows stayed the same.");
  });
});
