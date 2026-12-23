import { describe, expect, it } from "vitest";
import { chartTitle, sayFinding, WORDS } from "../src/lib/lang";

const EN = "The English sentence.";
const FINDINGS = {
  busiest: { busiest_weekday: "Wednesday", busiest_weekday_pct: 28.6 },
  mover: { dimension: "product_line", top_movers: [{ label: "Alpha", first_half: 1089, second_half: 2271 }] },
  volume: { first_half_rows: 40, second_half_rows: 20 },
  odd: { column: "revenue", outlier_count: 1, min_outlier: 500000, max_outlier: 500000, q1: 2378.4, q3: 3810 },
  odds: { column: "revenue", outlier_count: 4, min_outlier: 9000, max_outlier: 500000, q1: 2, q3: 3.25 },
  blank: { worst_column: "phone", worst_missing_pct: 32.4 },
  together: { pair: ["units", "revenue"], pearson_r: 0.8 },
  opposite: { pair: ["price", "units"], pearson_r: -0.5 },
  group: { column: "shop", dominant_value: "Salt Lake", count: 1200, total: 2000, share_pct: 60 },
  rising: { direction: "increasing", first_bucket_count: 6, last_bucket_count: 42 },
  flat: { direction: "flat", first_bucket_count: 6, last_bucket_count: 7 },
};

describe("findings in other languages", () => {
  it("leaves English to the server's own sentence", () => {
    expect(sayFinding(FINDINGS.busiest, EN, "en")).toBe(EN);
  });
  it.each(["bn", "hi"])("has a full sentence for every kind of finding (%s)", (lang) => {
    for (const metrics of Object.values(FINDINGS)) {
      const said = sayFinding(metrics, EN, lang);
      expect(said).not.toBe(EN);
      expect(said).not.toMatch(/undefined|NaN|null/);
    }
  });
  it("keeps the numbers and the names", () => {
    expect(sayFinding(FINDINGS.mover, EN, "bn")).toBe("“Product line” কলামে সবচেয়ে বেশি বদলেছে “Alpha”। সারির সংখ্যা ১,০৮৯ থেকে বেড়ে ২,২৭১ হয়েছে।");
    expect(sayFinding(FINDINGS.odd, EN, "bn")).toContain("৫,০০,০০০");
    expect(sayFinding(FINDINGS.group, EN, "hi")).toContain("“Salt Lake”");
  });
  it("falls back to English for a finding it doesn't know", () => {
    expect(sayFinding({ something_new: 1 }, EN, "bn")).toBe(EN);
    expect(sayFinding({ ...FINDINGS.together, all_clear: true }, EN, "bn")).toBe(EN);
    expect(sayFinding(undefined, EN, "bn")).toBe(EN);
  });
  it("has the same words in every language", () => {
    for (const lang of ["bn", "hi"]) expect(Object.keys(WORDS[lang])).toEqual(Object.keys(WORDS.en));
  });
  it("names the chart", () => {
    expect(chartTitle({ chartType: "time_series", agg: "count", interval: "day" }, "Rows per day", "bn")).toBe("প্রতিদিন সারির সংখ্যা");
    expect(chartTitle({}, "Rows per day", "en")).toBe("Rows per day");
  });
});
