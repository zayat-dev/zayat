import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  NrcError,
  formatNrc,
  getNrcCitizenships,
  getNrcStates,
  getNrcTownships,
  parseNrc,
  validateNrc,
  type Nrc,
  type NrcLang,
} from "../src/index.js";

interface Vector {
  fn: string;
  input: unknown;
  options?: Record<string, unknown>;
  expected: unknown;
  error?: string;
  candidates?: string[];
  note?: string;
}

const specUrl = new URL("../../../../spec/nrc.json", import.meta.url);
const vectors = JSON.parse(readFileSync(specUrl, "utf8")) as Vector[];

function run(v: Vector): unknown {
  const o = v.options ?? {};
  switch (v.fn) {
    case "parseNrc":
      return parseNrc(v.input as string);
    case "validateNrc":
      return validateNrc(v.input as string, o as { strict?: boolean });
    case "formatNrc":
      return formatNrc(v.input as Nrc, o.lang as NrcLang);
    case "getNrcStates":
      return getNrcStates();
    case "getNrcTownships":
      return getNrcTownships(v.input as number, o as { includeDisputed?: boolean });
    case "getNrcCitizenships":
      return getNrcCitizenships();
  }
  throw new Error(`unknown fn "${v.fn}" in spec`);
}

describe("spec/nrc.json", () => {
  it("has vectors", () => {
    expect(vectors.length).toBeGreaterThan(0);
  });

  for (const v of vectors) {
    const opts = v.options ? `, ${JSON.stringify(v.options)}` : "";
    it(`${v.fn}(${JSON.stringify(v.input)}${opts})`, () => {
      if (v.expected !== null) {
        expect(run(v)).toStrictEqual(v.expected);
        return;
      }
      let error: unknown;
      try {
        run(v);
      } catch (e) {
        error = e;
      }
      expect(error).toBeInstanceOf(NrcError);
      expect((error as NrcError).code).toBe(v.error);
      expect([...(error as NrcError).candidates]).toStrictEqual(v.candidates ?? []);
    });
  }
});
