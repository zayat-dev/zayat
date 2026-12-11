#!/usr/bin/env node
// Builds data/nrc/townships.json: NRC township codes (state number + township
// abbreviation in Burmese and English), cross-checked across independent
// community lists.
//
// The lists are used as fact sources only. Each one is fetched at a pinned
// commit, verified by SHA-256, reduced to (state, Burmese code, English code)
// facts and compared. No source file is copied into this repository.
//
// Usage: node pipeline/nrc/townships.mjs
// See data/nrc/REPORT.md for the method, the sources and the open questions.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "data", "nrc", "townships.json");
const DECISIONS = join(ROOT, "pipeline", "nrc", "decisions.json");

// Lists that copy one another are grouped into one lineage. Agreement is
// counted per lineage, so a copy can never confirm its own original.
// See REPORT.md ("Sources and lineages") for how lineages were determined.
const SOURCES = [
  {
    id: "htetoozin",
    lineage: "htetoozin",
    repo: "htetoozin/Myanmar-NRC",
    commit: "5e4648ea5c66c00ae14e925e97abe41b779600c9",
    path: "nrc.json",
    sha256: "74efd2b89dbc8d5f4c07cce57a3e6282532afc1bd2f908b19094c34e7f2663f5",
    extract: (j) =>
      j.data.map((r) => ({
        state: r.nrc_code,
        en: r.name_en,
        // usually "(code) name", twice "code (name)"
        mm: r.name_mm.match(/^\(([^)]*)\)/)?.[1] ?? r.name_mm.match(/^(\S+)\s*\(/)?.[1],
        name: r.name_mm.replace(/^\([^)]*\)\s*|^\S+\s*\(|\s*\)$/g, "").trim(),
      })),
  },
  {
    id: "thuraaung2493",
    lineage: "htetoozin",
    repo: "thuraaung2493/mm-nrc-converter",
    commit: "28312a9e97e8d37a4205ea05fe05cf63635cf3ba",
    path: "data/nrc.json",
    sha256: "5230aa59fb37d5d9c5bbb5fc13464ae94a8bfad51af1086353fc8e475ac8cf18",
    extract: (j) => j.flatMap((s) => s.townships.map((r) => ({ state: s.state, en: r.en, mm: r.mm }))),
  },
  {
    id: "chuuhtetnaing",
    lineage: "mpu",
    repo: "chuuhtetnaing/myanmar-nrc-format-dataset",
    commit: "8e959767b6ccfaa70ea7d3e269a546e769bb3347",
    path: "nrc_dataset.json",
    sha256: "b6db4a3000178e47fd613bf5b3363f8befeb20eb678668658786a14c6b5c0e27",
    extract: (j) =>
      j.map((r) => ({ state: r.state_code, en: r.township_code_en, mm: r.township_code_mm, name: r.township_mm })),
  },
  {
    id: "wai-lin",
    lineage: "mpu",
    repo: "wai-lin/mm-nrc",
    commit: "0e8d69675839fff021322ae964f4084a65720daf",
    path: "src/assets/NRC_Data.json",
    sha256: "e57ff9f5c1df8c00171e1c28e9f0867bede53a645f626582fe48f1ec1d47ffa1",
    extract: (j) =>
      j.nrcTownships.map((r) => ({
        state: r.stateCode.replace("*", ""),
        rawState: r.stateCode,
        en: r.short.en,
        mm: r.short.mm,
        name: r.name.mm,
      })),
  },
  {
    id: "ezysign",
    lineage: "ezysign",
    repo: "ezysign/mm-nrc-validator",
    commit: "7191211370f33a444a6474df2d405ef050053fc1",
    path: "src/nrccode.json",
    sha256: "ae45f17334dcbce1f055bf9a187ecd3fbee552559f35ee1fa2a45b7e404b1005",
    extract: (j) =>
      j.data.map((r) => ({
        state: myanmarToArabic(r.nrc_sr_code).replace("/", ""),
        en: null, // this list has Burmese codes only
        mm: r.nrc_township_code,
        name: r.nrc_township_name,
      })),
  },
];

// Accepted romanizations of each letter that occurs in township codes, as
// observed across the sources. The first one is the default.
const ROMAN = {
  "က": ["ka"], "ခ": ["kha"], "ဂ": ["ga"], "ဃ": ["ga", "gha"], "င": ["nga"],
  "စ": ["sa"], "ဆ": ["sa", "hsa"], "ဇ": ["za"], "ည": ["nya", "nja"], "ဏ": ["na"],
  "တ": ["ta"], "ထ": ["hta"], "ဒ": ["da"], "ဓ": ["da", "dha"], "န": ["na"],
  "ပ": ["pa"], "ဖ": ["pha", "hpa"], "ဗ": ["ba"], "ဘ": ["ba", "bha"], "မ": ["ma"],
  "ယ": ["ya"], "ရ": ["ya", "ra"], "လ": ["la"], "ဝ": ["wa"], "သ": ["tha"],
  "ဟ": ["ha"], "ဠ": ["la"], "အ": ["ah", "a", "aa"], "ဥ": ["ou", "u", "oo", "au"], "ဧ": ["e"],
};

function myanmarToArabic(s) {
  return String(s).replace(/[၀-၉]/g, (c) => String(c.charCodeAt(0) - 0x1040));
}

// Burmese code: drop spaces and zero-width characters; MYANMAR DIGIT ZERO (U+1040)
// is a common typo for the letter WA (U+101D).
function normMm(s) {
  return (s ?? "").replace(/[\s​-‍﻿]/g, "").replace(/၀/g, "ဝ");
}

function isCode(mm) {
  return [...mm].length >= 2 && [...mm].every((c) => c in ROMAN);
}

// Split an English code into one syllable per Burmese letter, or null when the
// English does not spell the Burmese code.
function syllables(en, mm) {
  const letters = [...mm];
  const e = en.toLowerCase().replace(/[^a-z]/g, "");
  const go = (i, p) => {
    if (i === letters.length) return p === e.length ? [] : null;
    const options = [...ROMAN[letters[i]]].sort((a, b) => b.length - a.length);
    for (const r of options) {
      if (!e.startsWith(r, p)) continue;
      const rest = go(i + 1, p + r.length);
      if (rest) return [r, ...rest];
    }
    return null;
  };
  return go(0, 0);
}

const camel = (parts) => parts.map((p) => p[0].toUpperCase() + p.slice(1)).join("");

async function fetchSource(src) {
  const url = `https://raw.githubusercontent.com/${src.repo}/${src.commit}/${src.path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${src.id}: HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const sha256 = createHash("sha256").update(buf).digest("hex");
  if (src.sha256 && src.sha256 !== sha256) throw new Error(`${src.id}: SHA-256 mismatch (${sha256})`);
  // Some files start with a newline or a BOM.
  return { url, sha256, json: JSON.parse(buf.toString("utf8").replace(/^﻿/, "")) };
}

async function main() {
  const rejected = []; // rows that are not usable facts
  const byKey = new Map(); // "state|mm" -> { state, mm, rows }
  const meta = [];

  for (const src of SOURCES) {
    const { url, sha256, json } = await fetchSource(src);
    meta.push({ id: src.id, lineage: src.lineage, url: `https://github.com/${src.repo}`, file: url, sha256 });
    for (const raw of src.extract(json)) {
      const state = Number(raw.state);
      const mm = normMm(raw.mm);
      const en = raw.en && raw.en.trim() !== "-" ? raw.en.trim() : null;
      const row = { source: src.id, lineage: src.lineage, en, rawMm: raw.mm, rawState: raw.rawState, name: raw.name };
      if (!(state >= 1 && state <= 14) || !isCode(mm)) {
        rejected.push({ ...row, state: raw.state, reason: "not a township code" });
        continue;
      }
      if (en && !syllables(en, mm)) {
        rejected.push({ ...row, state, mm, reason: "English code does not spell the Burmese code" });
        continue;
      }
      const key = `${state}|${mm}`;
      if (!byKey.has(key)) byKey.set(key, { state, mm, rows: [] });
      byKey.get(key).rows.push(row);
    }
  }

  const townships = [];
  for (const { state, mm, rows } of byKey.values()) {
    const lineages = new Set(rows.map((r) => r.lineage));
    const sources = SOURCES.map((s) => s.id).filter((id) => rows.some((r) => r.source === id));

    // English: the spelling given by the most lineages, then the default
    // romanization, then the spelling given by the most lists.
    const votes = new Map();
    for (const r of rows.filter((r) => r.en)) {
      const k = camel(syllables(r.en, mm));
      const v = votes.get(k) ?? { lineages: new Set(), sources: new Set() };
      v.lineages.add(r.lineage);
      v.sources.add(r.source);
      votes.set(k, v);
    }
    const fallback = camel([...mm].map((c) => ROMAN[c][0]));
    const ranked = [...votes.entries()].sort(
      ([a, x], [b, y]) =>
        y.lineages.size - x.lineages.size ||
        (b === fallback) - (a === fallback) ||
        y.sources.size - x.sources.size ||
        a.localeCompare(b),
    );
    const en = ranked[0]?.[0] ?? fallback;

    const notes = [];
    if (!votes.size) notes.push("no source gives an English code; English is the default romanization");
    if (lineages.size < 2) notes.push(`only in ${[...lineages].join(", ")} lineage (${sources.join(", ")})`);
    for (const id of sources) {
      const names = rows.filter((r) => r.source === id).map((r) => r.name ?? "?");
      if (names.length > 1) notes.push(`${id} lists this code ${names.length}× (${names.join(" / ")})`);
    }
    if (rows.some((r) => r.rawState === "9*")) notes.push('wai-lin lists it under state "9*" (Nay Pyi Taw)');

    const entry = { state, mm, en };
    const enVariants = ranked.slice(1).map(([k]) => k);
    if (enVariants.length) entry.enVariants = enVariants;
    entry.sources = sources;
    entry.status = lineages.size >= 2 ? "confirmed" : "disputed";
    if (notes.length) entry.notes = notes;
    townships.push(entry);
  }

  // Reviewed decisions on disputed codes (pipeline/nrc/decisions.json).
  const review = JSON.parse(readFileSync(DECISIONS, "utf8"));
  const dropped = [];
  for (const d of review.decisions) {
    const i = townships.findIndex((t) => t.state === d.state && t.mm === d.mm);
    if (i < 0) throw new Error(`decision for ${d.state}/${d.mm}: no such code in the sources`);
    const t = townships[i];
    if (d.action === "drop") {
      townships.splice(i, 1);
      dropped.push({ state: t.state, mm: t.mm, en: t.en, sources: t.sources, reason: d.reason });
    } else if (d.action === "keep") {
      t.status = "confirmed";
      (t.notes ??= []).push(`confirmed by review (${review.decided}): ${d.reason}`);
    } else if (d.action === "hold") {
      (t.notes ??= []).push(`kept as disputed by review (${review.decided}): ${d.reason}`);
    } else if (d.action === "verify") {
      (t.notes ??= []).push(`under review (${review.decided}): ${d.reason}`);
    } else {
      throw new Error(`decision for ${d.state}/${d.mm}: unknown action ${d.action}`);
    }
  }
  dropped.sort((a, b) => a.state - b.state || (a.mm < b.mm ? -1 : a.mm > b.mm ? 1 : 0));

  // Two Burmese codes with the same English code in one state make EN→MM ambiguous.
  for (const t of townships) {
    const clash = townships.filter(
      (u) => u !== t && u.state === t.state && u.en.toLowerCase() === t.en.toLowerCase(),
    );
    if (clash.length) {
      (t.notes ??= []).push(`English ${t.en} is also used for ${clash.map((u) => u.mm).join(", ")} in state ${t.state}`);
    }
  }

  townships.sort((a, b) => a.state - b.state || (a.mm < b.mm ? -1 : a.mm > b.mm ? 1 : 0));

  const out = {
    description:
      "Myanmar NRC township codes, cross-checked across independent community lists. " +
      "status is \"confirmed\" when at least two independent lineages list the same state and Burmese code, " +
      "or when a reviewed decision (pipeline/nrc/decisions.json) confirms it; dropped codes are listed under \"dropped\". " +
      "Generated by pipeline/nrc/townships.mjs; see data/nrc/REPORT.md. Do not edit by hand.",
    retrieved: "2026-12-11",
    sources: meta,
    townships,
    dropped,
  };
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");

  const count = (f) => townships.filter(f).length;
  console.log(`wrote ${OUT}`);
  console.log(`${townships.length} codes: ${count((t) => t.status === "confirmed")} confirmed, ${count((t) => t.status === "disputed")} disputed`);
  console.log(`${dropped.length} dropped by review`);
  console.log(`${rejected.length} rejected rows:`);
  for (const r of rejected) console.log(`  ${r.source} ${r.state}/${r.en ?? "-"} ${r.rawMm ?? "-"} (${r.name ?? ""}): ${r.reason}`);
  for (const m of meta) console.log(`  sha256 ${m.id} ${m.sha256}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
