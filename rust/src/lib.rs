//! Myanmar public data & text tools for developers. Early development.
//!
//! ```
//! assert_eq!(zayat::to_myanmar_digits("2026"), "၂၀၂၆");
//! assert_eq!(zayat::to_burmese_words(52000), "ငါးသောင်းနှစ်ထောင်");
//! ```

pub mod number;

pub use number::*;
