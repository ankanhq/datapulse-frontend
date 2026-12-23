import { describe, expect, it } from "vitest";
import { bestWeekday, fillDays, groupTotals, lastWeek, metricLabel, pickColumns, toBars } from "../src/lib/reportNumbers";

const series = (from, n, value) =>
  Array.from({ length: n }, (_, i) => ({ time: new Date(Date.UTC(2026, 10, from + i)).toISOString().slice(0, 10), value: value(i) }));

describe("page one of the PDF", () => {
  it("adds up money, never prices, ids or phone numbers", () => {
    const col = (name, type = "number", distinct) => ({ name, type, distinct });
    expect(pickColumns([col("order_total_id"), col("unit_price"), col("units"), col("amount")]).metric).toBe("amount");
    expect(pickColumns([col("price"), col("rating"), col("phone")]).metric).toBe(null);
    expect(pickColumns([col("shop", "text", 3), col("customer", "text", 900), col("item", "text", 4)]).groups.map((g) => g.name)).toEqual(["shop", "item"]);
    expect(metricLabel("units_sold")).toBe("Total units sold");
    expect(metricLabel("order_total")).toBe("Order total");
  });
  it("counts missing days as zero", () => {
    const days = fillDays([{ time: "2026-11-01", value: 5 }, { time: "2026-11-04T00:00:00", value: 7 }]);
    expect(days.map((d) => d.value)).toEqual([5, 0, 0, 7]);
    expect(days.map((d) => d.open)).toEqual([true, false, false, true]);
  });
  it("compares the last 7 days with the 7 before", () => {
    expect(lastWeek(fillDays(series(1, 14, (i) => (i < 7 ? 100 : 83))))).toEqual({ now: 581, was: 700, pct: -17 });
    expect(lastWeek(fillDays(series(1, 10, () => 1)))).toBe(null);
  });
  it("finds the best weekday, or says nothing when days are equal", () => {
    // 1 November 2026 is a Sunday.
    expect(bestWeekday(fillDays(series(1, 28, (i) => (i % 7 === 0 ? 90 : 40))))).toMatchObject({ name: "Sunday", avg: 90 });
    expect(bestWeekday(fillDays(series(1, 28, () => 5)))).toBe(null);
  });
  it("keeps the total the same in days, weeks and months, and marks part weeks", () => {
    for (const n of [30, 100, 900]) {
      const days = fillDays(series(1, n, (i) => i));
      const { bars } = toBars(days);
      expect(bars.reduce((t, b) => t + b.value, 0)).toBe((n * (n - 1)) / 2);
      expect(bars.length).toBeLessThanOrEqual(63);
    }
    const { unit, bars } = toBars(fillDays(series(1, 100, () => 1)));
    expect(unit).toBe("week");
    expect([bars[0].part, bars[1].part]).toEqual([true, false]);
  });
  it("puts what isn't listed into one line", () => {
    const rows = groupTotals([{ key: "A", values: [1, null, 4] }, { key: "B", values: [20] }], 100);
    expect(rows.map((r) => [r.name, r.value])).toEqual([["B", 20], ["A", 5], ["Everything else", 75]]);
  });
});
