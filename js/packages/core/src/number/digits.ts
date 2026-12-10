const MM = "၀၁၂၃၄၅၆၇၈၉";

/** Convert Arabic digits (0-9) in a number or string to Myanmar digits (၀-၉). */
export function toMyanmarDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => MM[Number(d)]!);
}

/** Convert Myanmar digits (၀-၉) in a string to Arabic digits (0-9). */
export function toArabicDigits(input: string): string {
  return String(input).replace(/[၀-၉]/g, (d) => String(MM.indexOf(d)));
}
