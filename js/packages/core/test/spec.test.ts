import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as zayat from "../src/number/index.js";

interface Vector {
  fn: string;
  input: unknown;
  expected: unknown;
  note?: string;
}

const specUrl = new URL("../../../../spec/number.json", import.meta.url);
const vectors = JSON.parse(readFileSync(specUrl, "utf8")) as Vector[];

const fns: Record<string, (input: never) => unknown> = { ...zayat };

describe("spec/number.json", () => {
  it("has vectors", () => {
    expect(vectors.length).toBeGreaterThan(0);
  });

  for (const v of vectors) {
    it(`${v.fn}(${JSON.stringify(v.input)})`, () => {
      const fn = fns[v.fn];
      expect(fn, `unknown fn "${v.fn}"`).toBeTypeOf("function");
      if (v.expected === null) {
        expect(() => fn!(v.input as never)).toThrow();
      } else {
        expect(fn!(v.input as never)).toStrictEqual(v.expected);
      }
    });
  }
});
