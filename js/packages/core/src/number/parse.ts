import { DIGIT_WORDS, DIGIT_WORD_VARIANTS, HALF, UNITS } from "./vocab.js";

type Token =
  | { kind: "count"; int: bigint; scale: number; digits: boolean }
  | { kind: "unit"; power: number }
  | { kind: "half" };

/** Longest words first, so ရာ့ wins over ရာ and ခုနှစ် over နှစ်. */
const WORDS: ReadonlyArray<readonly [string, Token]> = [
  ...DIGIT_WORDS.map((w, i): [string, Token] => [w, { kind: "count", int: BigInt(i), scale: 0, digits: false }]),
  ...DIGIT_WORD_VARIANTS.map(([w, i]): [string, Token] => [w, { kind: "count", int: BigInt(i), scale: 0, digits: false }]),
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
 * parseBurmeseAmount("သိန်း ၁၅၀")           // 15000000 (unit first, then a digit count)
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

  const [first, second] = tokens;
  let value: bigint;
  if (
    tokens.length === 2 &&
    first!.kind === "unit" &&
    first!.power >= 5 &&
    second!.kind === "count" &&
    second!.digits
  ) {
    // Unit-first style used in prices: သိန်း ၁၅၀ = 150 × 10^5.
    value = scaleCount(second!, first!.power);
  } else {
    value = expr(tokens);
  }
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
      tokens.push({ kind: "count", int: BigInt(whole! + frac), scale: frac.length, digits: true });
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
  } else if (left.length === 1 && left[0]!.kind === "count") {
    value = scaleCount(left[0]!, power);
  } else {
    // A spelled-out count, e.g. ငါးဆယ်သိန်း or တစ်ဆယ့်နှစ်ကုဋေ.
    const maxLeftUnit = Math.max(...left.map((t) => (t.kind === "unit" ? t.power : 0)));
    const allowed = power === 7 || (power >= 5 && maxLeftUnit <= 3);
    if (!allowed) throw new SyntaxError("parseBurmeseAmount: units out of order");
    value = expr(left) * unit;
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
