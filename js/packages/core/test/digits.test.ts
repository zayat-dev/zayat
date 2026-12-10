import { describe, expect, it } from "vitest";
import { toArabicDigits, toMyanmarDigits } from "../src/index.js";

describe("digits", () => {
  it("accepts numbers", () => {
    expect(toMyanmarDigits(2026)).toBe("၂၀၂၆");
  });
  it("round-trips mixed text", () => {
    expect(toArabicDigits(toMyanmarDigits("Room 42"))).toBe("Room 42");
  });
});
