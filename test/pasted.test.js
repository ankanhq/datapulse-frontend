import { describe, expect, it } from "vitest";
import { addNames, linkKind, readPaste, sheetLinkIn } from "../src/lib/pasted";

describe("pasted rows", () => {
  it("reads cells copied from a spreadsheet", () => {
    const t = readPaste("Date\tItem\tPrice\r\n2026-10-03\tJacket, blue\t1,850\r\n2026-10-04\tUmbrella\t25\r\n");
    expect(t).toMatchObject({ names: ["Date", "Item", "Price"], count: 2, noNames: false });
    expect(t.rows[0]).toEqual(["2026-10-03", "Jacket, blue", "1,850"]);
  });
  it("reads CSV with quotes, line breaks and blank lines", () => {
    const t = readPaste('Item,Note\nJacket,"two\nlines, ""big"""\n\nHat,\n');
    expect(t.count).toBe(2);
    expect(t.rows).toEqual([["Jacket", 'two\nlines, "big"'], ["Hat", ""]]);
  });
  it("notices rows without names, and can add some", () => {
    const text = "2026-10-03\tJacket\t185\n2026-10-04\tHat\t25";
    const t = readPaste(text);
    expect(t.noNames).toBe(true);
    expect(readPaste(addNames(text, t))).toMatchObject({ names: ["Column 1", "Column 2", "Column 3"], count: 2, noNames: false });
  });
  it("does not mistake a year or a code in a name for data", () => {
    expect(readPaste("Item\tQ1 2026\tSize (cm)\nHat\t4\t30").noNames).toBe(false);
  });
  it("is not a table when there is one line, or nothing", () => {
    expect(readPaste("hello there")).toBeNull();
    expect(readPaste(" \n ")).toBeNull();
  });
  it("reads one column", () => {
    expect(readPaste("Price\n12\n15")).toMatchObject({ names: ["Price"], count: 2 });
  });
});

describe("links", () => {
  const link = "https://docs.google.com/spreadsheets/d/abc_123/edit?gid=0#gid=0";
  it("finds a sheet link inside a message", () => {
    expect(sheetLinkIn(`Here you go: ${link} thanks`)).toBe(link);
  });
  it("tells links apart", () => {
    expect([link, "https://example.com/a.csv", "my sheet", ""].map(linkKind)).toEqual(["sheet", "other", "bad", "empty"]);
  });
});
