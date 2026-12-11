import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NRC_DATA_RETRIEVED, formatNrc, getNrcTownships, parseNrc, validateNrc } from "../src/index.js";

interface Township {
  state: number;
  mm: string;
  en: string;
  status: string;
}

const data = JSON.parse(
  readFileSync(new URL("../../../../data/nrc/townships.json", import.meta.url), "utf8"),
) as { retrieved: string; townships: Township[]; dropped: Township[] };

describe("generated township table", () => {
  it("matches data/nrc/townships.json (run `pnpm gen` if this fails)", () => {
    expect(NRC_DATA_RETRIEVED).toBe(data.retrieved);
    const table = Array.from({ length: 14 }, (_, i) =>
      getNrcTownships(i + 1, { includeDisputed: true }).map((t) => ({ state: i + 1, ...t })),
    ).flat();
    expect(table).toStrictEqual(data.townships.map(({ state, mm, en, status }) => ({ state, mm, en, status })));
  });

  it("leaves out disputed codes by default", () => {
    for (let s = 1; s <= 14; s++) {
      const want = data.townships.filter((t) => t.state === s && t.status === "confirmed").map((t) => t.mm);
      expect(getNrcTownships(s).map((t) => t.mm)).toStrictEqual(want);
    }
  });
});

describe("every township", () => {
  for (const t of data.townships) {
    it(`${t.state}/${t.mm} round-trips through Burmese`, () => {
      const nrc = { state: t.state, township: t.mm, citizenship: "နိုင်", number: "123456" };
      expect(parseNrc(formatNrc(nrc, "mm"))).toStrictEqual(nrc);
      expect(validateNrc(formatNrc(nrc, "mm")).status).toBe(
        t.status === "confirmed" ? "valid" : "valid_with_warning",
      );
    });
  }

  it("every dropped code is invalid", () => {
    for (const t of data.dropped) {
      expect(validateNrc(`${t.state}/${t.mm}(N)123456`).reason).toBe("UNKNOWN_TOWNSHIP");
    }
  });
});
