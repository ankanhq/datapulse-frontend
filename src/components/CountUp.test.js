import { expect, test } from "vitest";
import { valueAt } from "./CountUp";

test("counts to exactly the printed value", () => {
  expect(valueAt("+109%", 0)).toBe("+0%");
  expect(valueAt("500,000", 0.5)).toBe("250,000");
  expect(valueAt("1.25M", 0.5)).toBe("0.63M");
  expect(valueAt("Linked", 0.2)).toBe("Linked");
  for (const v of ["+109%", "500,000", "3 rows", "1.25M"]) expect(valueAt(v, 1)).toBe(v);
});
