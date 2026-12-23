import { describe, expect, it } from "vitest";
import { dateAxisLabels, fmtDate, fmtNumber, prettyName } from "../src/lib/format";

describe("format", () => {
  it("shows a plain date as that same day in any time zone", () => {
    const expected = new Date(2026, 5, 26).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
    expect(fmtDate("2026-06-26")).toBe(expected);
    expect(fmtDate("2026-06-26T00:00:00")).toBe(expected);
  });
  it("leaves text that isn't a date alone and marks blanks", () => {
    expect(fmtDate("soon")).toBe("soon");
    expect(fmtDate(null)).toBe("–");
    expect(fmtNumber(undefined)).toBe("–");
  });
  it("adds the year to axis labels only when the range crosses years", () => {
    expect(dateAxisLabels(["2026-01-02", "2026-03-04"], "day")[0]).not.toContain("2026");
    expect(dateAxisLabels(["2025-12-30", "2026-03-04"], "day")[0]).toContain("2025");
  });
  it("makes column names readable", () => {
    expect(prettyName("product_line")).toBe("Product line");
  });
});
