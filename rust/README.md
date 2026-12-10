# zayat

Myanmar public data & text tools for developers. **Early development**: more modules (NRC, phone, geo, postal codes, calendar, Zawgyi) are on the way.

No runtime dependencies.

```rust
use zayat::{parse_burmese_amount, to_arabic_digits, to_burmese_words, to_myanmar_digits};

assert_eq!(to_myanmar_digits("2026"), "၂၀၂၆");
assert_eq!(to_arabic_digits("၁၂၃"), "123");

assert_eq!(to_burmese_words(52000), "ငါးသောင်းနှစ်ထောင်");
assert_eq!(to_burmese_words(1500), "တစ်ထောင့်ငါးရာ");

assert_eq!(parse_burmese_amount("၅သိန်း"), Ok(500_000));
assert_eq!(parse_burmese_amount("၂သောင်းခွဲ"), Ok(25_000));
```

Behavior is defined by shared test vectors in [`spec/`](https://github.com/zayat-dev/zayat/tree/main/spec), so this crate and the npm package [`@zayatjs/core`](https://www.npmjs.com/package/@zayatjs/core) give the same results.

Project: https://github.com/zayat-dev/zayat · License: MIT
