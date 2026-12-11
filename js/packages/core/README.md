# @zayatjs/core

Myanmar public data & text tools for developers. **Early development**: more modules (NRC, phone, geo, postal codes, calendar, Zawgyi) are on the way.

Zero dependencies. ESM and CommonJS, with TypeScript types.

```js
import {
  toMyanmarDigits,
  toArabicDigits,
  toBurmeseWords,
  parseBurmeseAmount,
} from "@zayatjs/core";

toMyanmarDigits(2026); // "၂၀၂၆"
toArabicDigits("၁၂၃"); // "123"

toBurmeseWords(52000); // "ငါးသောင်းနှစ်ထောင်"
toBurmeseWords(1500); // "တစ်ထောင့်ငါးရာ"

parseBurmeseAmount("၅သိန်း"); // 500000
parseBurmeseAmount("၂သောင်းခွဲ"); // 25000
parseBurmeseAmount("ငါးသောင်းနှစ်ထောင်"); // 52000
```

`parseBurmeseAmount` throws a `SyntaxError` for text it cannot read and a `RangeError` for amounts that are not whole numbers or exceed `Number.MAX_SAFE_INTEGER`.

### NRC (unreleased)

```js
import { parseNrc, validateNrc, formatNrc, getNrcStates, getNrcTownships, getNrcCitizenships, NrcError } from "@zayatjs/core";

parseNrc("၁၂/ဥကတ(နိုင်)၁၂၃၄၅၆"); // { state: 12, township: "ဥကတ", citizenship: "နိုင်", number: "123456" }
parseNrc("12/UKaTa(N)123456"); // same: any case, spelling variants, mixed digits, extra spaces
formatNrc(parseNrc("12/OuKaTa(N)123456"), "mm"); // "၁၂/ဥကတ(နိုင်)၁၂၃၄၅၆"

validateNrc("13/MaNaTa(N)123456"); // status "valid_with_warning", reason "DISPUTED_TOWNSHIP"
validateNrc("13/MaNaTa(N)123456", { strict: true }); // status "invalid"

try {
  parseNrc("13/MaYaNa(N)123456");
} catch (e) {
  if (e instanceof NrcError) e.code; // "AMBIGUOUS_TOWNSHIP"; e.candidates: ["မယန", "မရန"]
}

getNrcTownships(12, { includeDisputed: false }); // [{ mm, en, status }, ...] for a dropdown
getNrcCitizenships(); // [{ mm: "နိုင်", en: "N" }, { mm: "ဧည့်", en: "E" }, { mm: "ပြု", en: "P" }]
```

`parseNrc`, `formatNrc` and `getNrcTownships` throw an `NrcError` with a `code`: `INVALID_FORMAT`, `UNKNOWN_STATE`, `UNKNOWN_TOWNSHIP`, `AMBIGUOUS_TOWNSHIP`, `UNKNOWN_CITIZENSHIP` or `INVALID_NUMBER`. An English township code that fits several Burmese codes is never guessed.

Behavior is defined by shared test vectors in [`spec/`](https://github.com/zayat-dev/zayat/tree/main/spec), so this package and the Rust crate [`zayat`](https://crates.io/crates/zayat) give the same results.

Project: https://github.com/zayat-dev/zayat · License: MIT
