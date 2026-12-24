import { expect, test } from "vitest";
import { sharesOf, shareText } from "./shares.js";

test("the six largest groups, and the rest together", () => {
  const items = Array.from({ length: 10 }, (_, i) => ({ label: `g${i}`, value: i + 1 }));
  const got = sharesOf(items, 60); // five more in groups that weren't sent
  expect(got.map((g) => g.label)).toEqual(["g9", "g8", "g7", "g6", "g5", "g4", "Everything else"]);
  expect(got.at(-1).value).toBe(60 - 45);
  expect(Math.abs(got.reduce((s, g) => s + g.share, 0) - 100) < 1e-9).toBe(true);
});

test("parts that don't make a whole have no round chart", () => {
  expect(sharesOf([{ label: "a", value: 5 }, { label: "b", value: -2 }])).toBe(null);
  expect(sharesOf([])).toBe(null);
  expect(sharesOf([{ label: "a", value: 0 }])).toBe(null);
});

test("decimals don't leave an empty extra group", () => {
  expect(sharesOf([{ label: "a", value: 0.1 }, { label: "b", value: 0.2 }], 0.3).length).toBe(2);
});

test("a small share isn't shown as nothing", () => {
  expect(shareText(0.2)).toBe("<1%");
  expect(shareText(99.8)).toBe(">99%");
  expect(shareText(33.4)).toBe("33%");
});

test("one name typed two ways is one group", () => {
  const got = sharesOf([{ label: "main street", value: 1 }, { label: "Main Street", value: 9 }]);
  expect(got).toEqual([{ label: "Main Street", value: 10, share: 100 }]);
});
