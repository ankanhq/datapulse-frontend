import { expect, test } from "vitest";
import { readCode, secondsLeft, waitFromError } from "./signInCode";

test("reads the full code however it arrives", () => {
  expect(readCode("12345678")).toBe("12345678");
  expect(readCode(" 1234 5678\n")).toBe("12345678");
  expect(readCode("1234-5678")).toBe("12345678");
  expect(readCode("Your Rowmira code is 482913. It lasts 1 hour.")).toBe("482913");
  expect(readCode("1")).toBe("1");
  expect(readCode("12a")).toBe("12");
  expect(readCode("")).toBe("");
});

test("knows how long to hold the next code", () => {
  expect(secondsLeft(30000, 0)).toBe(30);
  expect(secondsLeft(30000, 29500)).toBe(1);
  expect(secondsLeft(30000, 99000)).toBe(0);
  expect(waitFromError({ message: "For security purposes, you can only request this after 27 seconds." })).toBe(27);
  expect(waitFromError({ message: "email rate limit exceeded" })).toBe(0);
});
