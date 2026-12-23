import { describe, expect, it } from "vitest";
import { buildFixes, cleanFileName, isFixed } from "../src/lib/fixes";

const problems = [
  { kind: "repeats", id: "repeats" },
  { kind: "names", id: "n", column: "shop", to: "Salt Lake", options: [{ value: "Salt Lake" }, { value: "Saltlake" }] },
  { kind: "odd", id: "o", column: "amount", rows: [{ __rowid: 0, amount: 50000 }, { __rowid: 7, amount: 9000 }] },
];

describe("buildFixes", () => {
  it("asks for nothing until the owner chooses", () => {
    expect(buildFixes(problems, {})).toEqual({ remove_repeats: false, names: [], edits: [] });
  });
  it("sends only what was chosen, with the value the owner saw", () => {
    const fixes = buildFixes(problems, { n: { on: true, to: "Saltlake" }, o: { values: { 0: " 500 ", 7: "  " } } });
    expect(fixes.remove_repeats).toBe(false);
    expect(fixes.names).toEqual([{ column: "shop", values: ["Salt Lake"], to: "Saltlake" }]);
    expect(fixes.edits).toEqual([{ row: 0, column: "amount", old: 50000, value: "500" }]);
  });
  it("treats an emptied box as no fix", () => {
    expect(isFixed({ values: { 0: " " } })).toBe(false);
  });
});

it("names the clean copy after the file", () => {
  expect(cleanFileName("November orders.xlsx")).toBe("November orders-clean.csv");
  expect(cleanFileName("")).toBe("rowmira-clean.csv");
});
