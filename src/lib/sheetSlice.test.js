import { expect, test } from "vitest";
import { sliceColumns, sliceIds } from "./sheetSlice";

test("shows the proof row among its neighbours", () => {
  expect(sliceIds([2031], 5219)).toEqual([2028, 2029, 2030, 2031, 2032, 2033, 2034]);
  expect(sliceIds([0], 5219)[0]).toBe(0);
  expect(sliceIds([5218], 5219).at(-1)).toBe(5218);
  expect(sliceIds([1], 3)).toEqual([0, 1, 2]);
  expect(sliceIds([], 10)).toEqual([]);
});

test("keeps ordinary rows in view when proof rows come in a run", () => {
  const run = Array.from({ length: 18 }, (_, i) => 15 + i);
  const ids = sliceIds(run, 825);
  expect(ids).toContain(15);
  expect(ids.filter((i) => run.includes(i)).length).toBeLessThan(ids.length);
});

test("always includes the columns the finding is about", () => {
  const cols = ["a", "b", "c", "d", "e", "f"].map((name) => ({ name }));
  expect(sliceColumns(cols, ["f"]).map((c) => c.name)).toEqual(["a", "b", "f"]);
});
