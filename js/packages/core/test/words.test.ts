import { describe, expect, it } from "vitest";
import { toBurmeseWords } from "../src/index.js";

describe("toBurmeseWords", () => {
  it.each([-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])("rejects %s", (n) => {
    expect(() => toBurmeseWords(n)).toThrow(RangeError);
  });

  it("rejects non-numbers", () => {
    expect(() => toBurmeseWords("5" as unknown as number)).toThrow(TypeError);
  });

  it("never emits non-canonical mark order (asat before dot below)", () => {
    for (let n = 0; n <= 20_000; n++) {
      expect(toBurmeseWords(n)).not.toContain("\u103A\u1037");
    }
  });
});
