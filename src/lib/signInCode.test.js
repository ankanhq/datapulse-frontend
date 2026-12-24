import { expect, test } from "vitest";
import { readCode } from "./signInCode";

test("reads the full code however it arrives", () => {
  expect(readCode("12345678")).toBe("12345678");
  expect(readCode(" 1234 5678\n")).toBe("12345678");
  expect(readCode("1234-5678")).toBe("12345678");
  expect(readCode("Your Rowmira code is 482913. It lasts 1 hour.")).toBe("482913");
  expect(readCode("1")).toBe("1");
  expect(readCode("12a")).toBe("12");
  expect(readCode("")).toBe("");
});
