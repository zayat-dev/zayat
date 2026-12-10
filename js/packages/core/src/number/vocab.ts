/** Shared Burmese number vocabulary. Keep in sync with rust/src/number/vocab.rs. */

/** Digit words 0–9. 7 is spelled ခုနစ်. */
export const DIGIT_WORDS = [
  "သုည",
  "တစ်",
  "နှစ်",
  "သုံး",
  "လေး",
  "ငါး",
  "ခြောက်",
  "ခုနစ်",
  "ရှစ်",
  "ကိုး",
] as const;

/** Other digit spellings accepted when parsing: [word, value]. */
export const DIGIT_WORD_VARIANTS: ReadonlyArray<readonly [string, number]> = [["ခုနှစ်", 7]];

export interface Unit {
  /** Power of ten. */
  readonly power: number;
  /** Form used when no other digit follows, e.g. ဆယ်. */
  readonly plain: string;
  /** Combining form used when another digit follows, e.g. ဆယ့်. Same as plain if there is none. */
  readonly combining: string;
}

/**
 * Units 10^1 … 10^7, smallest first.
 * Combining forms add dot below (U+1037), placed before asat (U+103A) in canonical order.
 */
export const UNITS: readonly Unit[] = [
  { power: 1, plain: "ဆယ်", combining: "ဆယ့်" }, // ဆယ် / ဆယ့်
  { power: 2, plain: "ရာ", combining: "ရာ့" }, // ရာ / ရာ့
  { power: 3, plain: "ထောင်", combining: "ထောင့်" }, // ထောင် / ထောင့်
  { power: 4, plain: "သောင်း", combining: "သောင်း" },
  { power: 5, plain: "သိန်း", combining: "သိန်း" },
  { power: 6, plain: "သန်း", combining: "သန်း" },
  { power: 7, plain: "ကုဋေ", combining: "ကုဋေ" },
];

/** ခွဲ: "and a half" of the unit before it, e.g. ၂သောင်းခွဲ = 25,000. */
export const HALF = "ခွဲ";
