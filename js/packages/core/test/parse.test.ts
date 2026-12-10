import { describe, expect, it } from "vitest";
import { parseBurmeseAmount, toBurmeseWords } from "../src/index.js";

describe("parseBurmeseAmount", () => {
  it("round-trips toBurmeseWords", () => {
    for (let n = 0; n <= 200_000; n++) {
      expect(parseBurmeseAmount(toBurmeseWords(n))).toBe(n);
    }
    for (let i = 0; i < 2_000; i++) {
      const n = (i * 7_919_993_771) % Number.MAX_SAFE_INTEGER;
      expect(parseBurmeseAmount(toBurmeseWords(n))).toBe(n);
    }
  });

  it("reports error kinds", () => {
    expect(() => parseBurmeseAmount(5 as unknown as string)).toThrow(TypeError);
    expect(() => parseBurmeseAmount("abc")).toThrow(SyntaxError);
    expect(() => parseBurmeseAmount("၁.၅")).toThrow(RangeError);
    expect(() => parseBurmeseAmount("၂၀၀၀၀၀ကုဋေကုဋေ")).toThrow(RangeError);
  });
});
