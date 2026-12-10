import { DIGIT_WORDS, DIGIT_WORD_VARIANTS, HALF, UNITS } from "./vocab.js";

type Token =
  | { kind: "count"; int: bigint; scale: number }
  | { kind: "unit"; power: number }
  | { kind: "half" };

/** Longest words first, so ရာ့ wins over ရာ and ခုနှစ် over နှစ်. */
const WORDS: ReadonlyArray<readonly [string, Token]> = [
  ...DIGIT_WORDS.map((w, i): [string, Token] => [w, { kind: "count", int: BigInt(i), scale: 0 }]),
  ...DIGIT_WORD_VARIANTS.map(([w, i]): [string, Token] => [w, { kind: "count", int: BigInt(i), scale: 0 }]),
  ...UNITS.flatMap((u): Array<[string, Token]> => [
    [u.plain, { kind: "unit", power: u.power }],
    [u.combining, { kind: "unit", power: u.power }],
  ]),
  [HALF, { kind: "half" }] as [string, Token],
].sort((a, b) => b[0].length - a[0].length);

const DIGIT_RUN = /^[0-9၀-၉][0-9၀-၉,.]*/;
const NUMBER = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/;
const MAX = BigInt(Number.MAX_SAFE_INTEGER);

/**
 * Parse a Burmese amount written with digits and/or words into a number.
 *
 * Accepts Myanmar or Arabic digits (with optional thousands commas and decimals),
 * digit words (ငါး, ခုနစ်/ခုနှစ် …), units ဆယ် ရာ ထောင် သောင်း သိန်း သန်း ကုဋေ in
 * plain or combining form, and ခွဲ ("and a half" of the unit before it).
 * Spaces are ignored.
 *
 * @example
 * parseBurmeseAmount("၅သိန်း")              // 500000
 * parseBurmeseAmount("၂သောင်းခွဲ")          // 25000
 * parseBurmeseAmount("ငါးသောင်းနှစ်ထောင်") // 52000
 * parseBurmeseAmount("သိန်း ၁၅၀")           // 15000000 (unit first, then the count)
 * parseBurmeseAmount("သိန်းငါးဆယ်")          // 5000000
 *
 * @throws {TypeError} if `text` is not a string
 * @throws {SyntaxError} if `text` is not a valid amount
 * @throws {RangeError} if the amount is not a whole number or exceeds Number.MAX_SAFE_INTEGER
 */
export function parseBurmeseAmount(text: string): number {
  if (typeof text !== "string") {
    throw new TypeError(`parseBurmeseAmount: expected a string, got ${typeof text}`);
  }
  const tokens = tokenize(text);
  if (tokens.length === 0) throw new SyntaxError("parseBurmeseAmount: empty amount");

  const [first, ...rest] = tokens;
  const value =
    first!.kind === "unit" && first!.power >= 5 && isUnitFirstCount(rest)
      ? // Unit-first style: သိန်း၁၅၀ = 150 × 10^5, သိန်းငါးဆယ် = 50 × 10^5.
        countTimesUnit(rest, first!.power)
      : expr(tokens);
  if (value > MAX) throw new RangeError("parseBurmeseAmount: amount exceeds Number.MAX_SAFE_INTEGER");
  return Number(value);
}

function tokenize(input: string): Token[] {
  // Ignore whitespace (incl. zero-width space); put asat + dot below into canonical order.
  const text = input.replace(/[\s\u200B]+/g, "").replace(/\u103A\u1037/g, "\u1037\u103A");
  const tokens: Token[] = [];
  let i = 0;
  outer: while (i < text.length) {
    const rest = text.slice(i);
    const run = DIGIT_RUN.exec(rest);
    if (run) {
      const ascii = run[0].replace(/[၀-၉]/g, (d) => String(d.charCodeAt(0) - 0x1040));
      if (!NUMBER.test(ascii)) throw new SyntaxError(`parseBurmeseAmount: malformed number "${run[0]}"`);
      const [whole, frac = ""] = ascii.replace(/,/g, "").split(".");
      tokens.push({ kind: "count", int: BigInt(whole! + frac), scale: frac.length });
      i += run[0].length;
      continue;
    }
    for (const [word, token] of WORDS) {
      if (rest.startsWith(word)) {
        tokens.push(token);
        i += word.length;
        continue outer;
      }
    }
    throw new SyntaxError(`parseBurmeseAmount: unexpected text "${rest}"`);
  }
  return tokens;
}

/** count × 10^power, which must be a whole number. */
function scaleCount(t: Extract<Token, { kind: "count" }>, power: number): bigint {
  const num = t.int * 10n ** BigInt(power);
  const den = 10n ** BigInt(t.scale);
  if (num % den !== 0n) throw new RangeError("parseBurmeseAmount: amount is not a whole number");
  return num / den;
}

/**
 * After a leading သိန်း/သန်း/ကုဋေ, is the rest a count for it?
 * A count is digits, or words using units up to ထောင် (ငါးဆယ်, နှစ်ရာ …).
 * Otherwise (e.g. သိန်းငါးသောင်း, သိန်းခွဲ) the bare unit means one of it.
 */
function isUnitFirstCount(rest: readonly Token[]): boolean {
  return rest.length > 0 && rest.every((t) => t.kind === "count" || (t.kind === "unit" && t.power <= 3));
}

/** count × 10^power, where count is one number token or a spelled-out expression. */
function countTimesUnit(count: readonly Token[], power: number): bigint {
  const [t] = count;
  if (count.length === 1 && t!.kind === "count") return scaleCount(t!, power);
  return expr(count) * 10n ** BigInt(power);
}

function expr(tokens: readonly Token[]): bigint {
  let at = -1;
  let power = 0;
  tokens.forEach((t, i) => {
    if (t.kind === "unit" && t.power >= power) {
      power = t.power;
      at = i;
    }
  });

  if (at < 0) {
    const [t] = tokens;
    if (tokens.length !== 1 || t!.kind !== "count") {
      throw new SyntaxError("parseBurmeseAmount: expected a single number");
    }
    return scaleCount(t!, 0);
  }

  const unit = 10n ** BigInt(power);
  const left = tokens.slice(0, at);
  let right = tokens.slice(at + 1);
  const half = right[0]?.kind === "half";
  if (half) right = right.slice(1);

  let value: bigint;
  if (left.length === 0) {
    value = unit; // ထောင့်ငါးရာ: a bare unit means one of it
  } else {
    // A count before the unit: ၅သိန်း, or spelled out as in ငါးဆယ်သိန်း, တစ်ဆယ့်နှစ်ကုဋေ.
    const maxLeftUnit = Math.max(...left.map((t) => (t.kind === "unit" ? t.power : 0)));
    const plainCount = left.length === 1 && left[0]!.kind === "count";
    const allowed = plainCount || power === 7 || (power >= 5 && maxLeftUnit <= 3);
    if (!allowed) throw new SyntaxError("parseBurmeseAmount: units out of order");
    value = countTimesUnit(left, power);
  }

  if (half) {
    if (right.length > 0) throw new SyntaxError(`parseBurmeseAmount: nothing may follow ${HALF}`);
    return value + unit / 2n;
  }
  if (right.length > 0) {
    const rest = expr(right);
    if (rest >= unit) throw new SyntaxError("parseBurmeseAmount: units out of order");
    value += rest;
  }
  return value;
}
