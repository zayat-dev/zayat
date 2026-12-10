//! Shared Burmese number vocabulary. Keep in sync with js/packages/core/src/number/vocab.ts and go/number/vocab.go.

/// Digit words 0–9. 7 is spelled ခုနစ်.
pub(crate) const DIGIT_WORDS: [&str; 10] = [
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
];

/// Other digit spellings accepted when parsing: (word, value).
pub(crate) const DIGIT_WORD_VARIANTS: [(&str, u8); 1] = [("ခုနှစ်", 7)];

pub(crate) struct Unit {
    /// Power of ten.
    pub power: u32,
    /// Form used when no other digit follows, e.g. ဆယ်.
    pub plain: &'static str,
    /// Combining form used when another digit follows, e.g. ဆယ့်. Same as `plain` if there is none.
    pub combining: &'static str,
}

/// Units 10^1 … 10^7, smallest first.
/// Combining forms add dot below (U+1037), placed before asat (U+103A) in canonical order.
pub(crate) const UNITS: [Unit; 7] = [
    Unit {
        power: 1,
        plain: "ဆ\u{101A}\u{103A}",
        combining: "ဆ\u{101A}\u{1037}\u{103A}",
    }, // ဆယ် / ဆယ့်
    Unit {
        power: 2,
        plain: "ရ\u{102C}",
        combining: "ရ\u{102C}\u{1037}",
    }, // ရာ / ရာ့
    Unit {
        power: 3,
        plain: "ထ\u{1031}\u{102C}\u{1004}\u{103A}",
        combining: "ထ\u{1031}\u{102C}\u{1004}\u{1037}\u{103A}",
    }, // ထောင် / ထောင့်
    Unit {
        power: 4,
        plain: "သောင်း",
        combining: "သောင်း",
    },
    Unit {
        power: 5,
        plain: "သိန်း",
        combining: "သိန်း",
    },
    Unit {
        power: 6,
        plain: "သန်း",
        combining: "သန်း",
    },
    Unit {
        power: 7,
        plain: "ကုဋေ",
        combining: "ကုဋေ",
    },
];

/// ခွဲ: "and a half" of the unit before it, e.g. ၂သောင်းခွဲ = 25,000.
pub(crate) const HALF: &str = "ခွဲ";
