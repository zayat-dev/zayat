import { DIGIT_WORDS, UNITS } from "./vocab.js";

const KUDE = 10_000_000; // ကုဋေ, 10^7

/**
 * Spell a non-negative integer in Burmese words.
 *
 * Units: ဆယ် ရာ ထောင် သောင်း သိန်း သန်း ကုဋေ. A unit takes its combining form
 * (ဆယ့် ရာ့ ထောင့်) when another non-zero digit follows it. Above ကုဋေ, the
 * count of ကုဋေ is itself spelled out: 10^8 → တစ်ဆယ်ကုဋေ.
 *
 * @example toBurmeseWords(52000) // "ငါးသောင်းနှစ်ထောင်"
 * @throws {TypeError} if `n` is not a number
 * @throws {RangeError} if `n` is negative, not an integer, or above Number.MAX_SAFE_INTEGER
 */
export function toBurmeseWords(n: number): string {
  if (typeof n !== "number") {
    throw new TypeError(`toBurmeseWords: expected a number, got ${typeof n}`);
  }
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new RangeError(`toBurmeseWords: expected a non-negative safe integer, got ${n}`);
  }
  return n === 0 ? DIGIT_WORDS[0] : spell(n);
}

function spell(n: number): string {
  if (n >= KUDE) {
    const rest = n % KUDE;
    return spell(Math.floor(n / KUDE)) + UNITS[6]!.plain + (rest > 0 ? belowKude(rest) : "");
  }
  return belowKude(n);
}

/** 1 ≤ n < 10^7 */
function belowKude(n: number): string {
  let out = "";
  for (let power = 6; power >= 0; power--) {
    const scale = 10 ** power;
    const digit = Math.floor(n / scale) % 10;
    if (digit === 0) continue;
    out += DIGIT_WORDS[digit];
    if (power > 0) {
      const unit = UNITS[power - 1]!;
      out += n % scale > 0 ? unit.combining : unit.plain;
    }
  }
  return out;
}
