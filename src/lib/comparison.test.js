import { expect, test } from "vitest";
import { buildComparison } from "./comparison";

const side = (total, drivers) => ({ total, drivers: Object.entries(drivers).map(([label, value]) => ({ label, value })) });
const says = (a, b, agg, more) => buildComparison(a, b, agg, more).narrative;

test("the sentence says what was measured and for whom", () => {
  const a = side(100, { North: 60, South: 40 });
  const b = side(150, { North: 100, South: 50 });
  const names = ["Delta", "Alpha"];
  expect(says(a, b, "count")).toBe("Rows went up by 50 (+50.0%). North changed the most (+40).");
  expect(says(a, b, "sum", { measure: "revenue" })).toBe("Total revenue went up by 50 (+50.0%). North changed the most (+40).");
  expect(says(a, b, "count", { over: false, names })).toBe("Alpha has 50 more rows than Delta (+50.0%). The biggest gap is in North (+40).");
  expect(says(b, a, "avg", { over: false, names, measure: "revenue" })).toBe("Average revenue is lower for Alpha than for Delta, by 50 (-33.3%). The biggest gap is in North (-40).");
  expect(says(a, a, "sum", { over: false, names, measure: "revenue" })).toBe("Total revenue is the same for Delta and Alpha.");
});

test("a big total has no paise", () => {
  expect(says(side(1000, {}), side(6686818.5, { A: 6685818.5 }), "sum", { measure: "sales" })).toContain("6,685,819");
});
