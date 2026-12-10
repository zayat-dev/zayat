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

Behavior is defined by shared test vectors in [`spec/`](https://github.com/zayat-dev/zayat/tree/main/spec), so this package and the Rust crate [`zayat`](https://crates.io/crates/zayat) give the same results.

Project: https://github.com/zayat-dev/zayat · License: MIT
