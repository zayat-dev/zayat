import { toMyanmarDigits } from "../number/digits.js";
import { LETTERS, TOWNSHIPS } from "./data.js";
import {
  NrcError,
  type Nrc,
  type NrcCitizenship,
  type NrcLang,
  type NrcState,
  type NrcTownship,
  type NrcValidation,
} from "./types.js";

interface Row {
  mm: string;
  en: string;
  disputed: boolean;
}

const STATES = 14;

/** State -> township rows, in data order. */
const BY_STATE = new Map<number, Row[]>();
for (const [state, mm, en, disputed] of TOWNSHIPS) {
  let rows = BY_STATE.get(state);
  if (!rows) BY_STATE.set(state, (rows = []));
  rows.push({ mm, en, disputed });
}

/** Burmese letter -> accepted English spellings, lower case. */
const SPELLINGS = new Map(LETTERS.map(([c, s]) => [c, s.map((x) => x.toLowerCase())]));

const CITIZENSHIPS: readonly NrcCitizenship[] = [
  { mm: "နိုင်", en: "N" },
  { mm: "ဧည့်", en: "E" },
  { mm: "ပြု", en: "P" },
];

/** Whitespace (Unicode White_Space) and zero-width characters, which input may contain anywhere. */
function isIgnorable(cp: number): boolean {
  return (
    (cp >= 0x09 && cp <= 0x0d) ||
    cp === 0x20 ||
    cp === 0x85 ||
    cp === 0xa0 ||
    cp === 0x1680 ||
    (cp >= 0x2000 && cp <= 0x200d) ||
    cp === 0x2028 ||
    cp === 0x2029 ||
    cp === 0x202f ||
    cp === 0x205f ||
    cp === 0x2060 ||
    cp === 0x3000 ||
    cp === 0xfeff
  );
}

/** Drop ignorable characters; full-width ( ) / become ASCII. */
function normalize(text: string): string {
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (isIgnorable(cp)) continue;
    out += cp === 0xff08 ? "(" : cp === 0xff09 ? ")" : cp === 0xff0f ? "/" : ch;
  }
  return out;
}

/** Arabic or Myanmar digits (mixed) to ASCII digits, or null if anything else is present. */
function readDigits(s: string): string | null {
  let out = "";
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (cp >= 0x30 && cp <= 0x39) out += ch;
    else if (cp >= 0x1040 && cp <= 0x1049) out += String(cp - 0x1040);
    else return null;
  }
  return out;
}

function count(s: string, c: string): number {
  return s.split(c).length - 1;
}

/** Letters U+1000–U+102A, and MYANMAR DIGIT ZERO, a common typo for the letter WA. */
function isBurmeseLetter(ch: string): boolean {
  const cp = ch.codePointAt(0)!;
  return (cp >= 0x1000 && cp <= 0x102a) || cp === 0x1040;
}

/** Can the lower-case English code `en` be read as the Burmese code `mm`, one syllable per letter? */
function spells(en: string, mm: string): boolean {
  const letters = [...mm];
  const go = (i: number, at: number): boolean => {
    if (i === letters.length) return at === en.length;
    return (SPELLINGS.get(letters[i]!) ?? []).some((s) => en.startsWith(s, at) && go(i + 1, at + s.length));
  };
  return go(0, 0);
}

function stateRows(state: number): Row[] {
  const rows = Number.isInteger(state) ? BY_STATE.get(state) : undefined;
  if (!rows) throw new NrcError("UNKNOWN_STATE");
  return rows;
}

function findTownship(state: number, code: string): Row {
  const rows = stateRows(state);
  const chars = [...code];
  if (chars.length > 0 && chars.every(isBurmeseLetter)) {
    const mm = code.replace(/၀/g, "ဝ");
    const row = rows.find((r) => r.mm === mm);
    if (!row) throw new NrcError("UNKNOWN_TOWNSHIP");
    return row;
  }
  if (/^[A-Za-z]+$/.test(code)) {
    const en = code.toLowerCase();
    const matches = rows.filter((r) => spells(en, r.mm));
    if (matches.length === 0) throw new NrcError("UNKNOWN_TOWNSHIP");
    if (matches.length > 1) throw new NrcError("AMBIGUOUS_TOWNSHIP", matches.map((r) => r.mm));
    return matches[0]!;
  }
  throw new NrcError("INVALID_FORMAT");
}

function findCitizenship(s: string): NrcCitizenship {
  // Marks in canonical order: dot below before asat, i before u.
  const mm = s.replace(/့်/g, "့်").replace(/ုိ/g, "ို");
  const en = /^[A-Za-z]+$/.test(s) ? s.toUpperCase() : null;
  const c = CITIZENSHIPS.find((c) => c.mm === mm || c.en === en);
  if (!c) throw new NrcError("UNKNOWN_CITIZENSHIP");
  return c;
}

function read(text: string): { nrc: Nrc; disputed: boolean } {
  if (typeof text !== "string") throw new TypeError("NRC must be a string");
  const s = normalize(text);
  if (count(s, "/") !== 1 || count(s, "(") !== 1 || count(s, ")") !== 1) {
    throw new NrcError("INVALID_FORMAT");
  }
  const slash = s.indexOf("/");
  const open = s.indexOf("(");
  const close = s.indexOf(")");
  if (!(slash < open && open < close)) throw new NrcError("INVALID_FORMAT");

  const stateDigits = readDigits(s.slice(0, slash));
  if (stateDigits === null || stateDigits.length < 1 || stateDigits.length > 2) {
    throw new NrcError("INVALID_FORMAT");
  }
  const state = Number(stateDigits);
  const code = s.slice(slash + 1, open);
  if (code === "") throw new NrcError("INVALID_FORMAT");
  const township = findTownship(state, code);
  const citizenship = findCitizenship(s.slice(open + 1, close));
  const number = readDigits(s.slice(close + 1));
  if (number === null || number.length !== 6) throw new NrcError("INVALID_NUMBER");

  return {
    nrc: { state, township: township.mm, citizenship: citizenship.mm, number },
    disputed: township.disputed,
  };
}

/**
 * Parse an NRC written in Burmese or English.
 *
 * Accepts Myanmar, Arabic or mixed digits, whitespace and zero-width characters
 * anywhere, full-width ( ) /, any case and any accepted romanization of the
 * township code (UKaTa, OuKaTa), and ၀ typed for ဝ in a Burmese township code.
 * Disputed township codes are accepted; dropped ones are not.
 *
 * @example
 * parseNrc("12/OuKaTa(N)123456")
 * // { state: 12, township: "ဥကတ", citizenship: "နိုင်", number: "123456" }
 * parseNrc("၁၂/ဥကတ(နိုင်)၁၂၃၄၅၆") // same
 *
 * @throws {NrcError} with a `code`. An English township code that fits several
 *   Burmese codes (13/MaYaNa = မယန or မရန) throws AMBIGUOUS_TOWNSHIP with
 *   `candidates`; it is never guessed.
 */
export function parseNrc(text: string): Nrc {
  return read(text).nrc;
}

/**
 * Check an NRC without throwing.
 *
 * By default a disputed township code gives "valid_with_warning" (reason
 * DISPUTED_TOWNSHIP); with `strict: true` it is "invalid". Validity means the
 * format and codes are known: it says nothing about whether a card was issued.
 */
export function validateNrc(text: string, options: { strict?: boolean } = {}): NrcValidation {
  try {
    const { nrc, disputed } = read(text);
    if (!disputed) return { status: "valid", reason: null, nrc };
    if (options.strict) return { status: "invalid", reason: "DISPUTED_TOWNSHIP", nrc: null };
    return { status: "valid_with_warning", reason: "DISPUTED_TOWNSHIP", nrc };
  } catch (e) {
    if (!(e instanceof NrcError)) throw e;
    const result: NrcValidation = { status: "invalid", reason: e.code, nrc: null };
    if (e.code === "AMBIGUOUS_TOWNSHIP") result.candidates = [...e.candidates];
    return result;
  }
}

/**
 * Format an NRC in canonical Burmese or English form.
 *
 * @example
 * const nrc = { state: 12, township: "ဥကတ", citizenship: "နိုင်", number: "123456" };
 * formatNrc(nrc, "en") // "12/OuKaTa(N)123456"
 * formatNrc(nrc, "mm") // "၁၂/ဥကတ(နိုင်)၁၂၃၄၅၆"
 *
 * @throws {NrcError} if a field is not valid: `township` and `citizenship`
 *   must be Burmese, `number` six ASCII digits.
 */
export function formatNrc(nrc: Nrc, lang: NrcLang): string {
  if (lang !== "en" && lang !== "mm") throw new TypeError(`lang must be "en" or "mm"`);
  const rows = stateRows(nrc.state);
  const township = rows.find((r) => r.mm === nrc.township);
  if (!township) throw new NrcError("UNKNOWN_TOWNSHIP");
  const citizenship = CITIZENSHIPS.find((c) => c.mm === nrc.citizenship);
  if (!citizenship) throw new NrcError("UNKNOWN_CITIZENSHIP");
  if (typeof nrc.number !== "string" || !/^[0-9]{6}$/.test(nrc.number)) {
    throw new NrcError("INVALID_NUMBER");
  }
  return lang === "en"
    ? `${nrc.state}/${township.en}(${citizenship.en})${nrc.number}`
    : `${toMyanmarDigits(nrc.state)}/${township.mm}(${citizenship.mm})${toMyanmarDigits(nrc.number)}`;
}

/** NRC state numbers 1–14 for a form dropdown. */
export function getNrcStates(): NrcState[] {
  return Array.from({ length: STATES }, (_, i) => ({
    state: i + 1,
    en: String(i + 1),
    mm: toMyanmarDigits(i + 1),
  }));
}

/**
 * Township codes of a state for a form dropdown, in Burmese alphabetical order.
 * Confirmed codes only, unless `includeDisputed` is true.
 *
 * @throws {NrcError} UNKNOWN_STATE if `state` is not 1–14.
 */
export function getNrcTownships(state: number, options: { includeDisputed?: boolean } = {}): NrcTownship[] {
  return stateRows(state)
    .filter((r) => options.includeDisputed || !r.disputed)
    .map((r) => ({ mm: r.mm, en: r.en, status: r.disputed ? "disputed" : "confirmed" }));
}

/** Supported citizenship types: နိုင် (N), ဧည့် (E), ပြု (P). */
export function getNrcCitizenships(): NrcCitizenship[] {
  return CITIZENSHIPS.map((c) => ({ ...c }));
}
