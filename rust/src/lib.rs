//! Myanmar public data & text tools for developers. Early development.
//!
//! ```
//! assert_eq!(zayat::to_myanmar_digits("2026"), "၂၀၂၆");
//! assert_eq!(zayat::to_burmese_words(52000), "ငါးသောင်းနှစ်ထောင်");
//!
//! let nrc = zayat::nrc::parse("12/OuKaTa(N)123456").unwrap();
//! assert_eq!(zayat::nrc::format(&nrc, zayat::nrc::Lang::Mm).unwrap(), "၁၂/ဥကတ(နိုင်)၁၂၃၄၅၆");
//! ```

pub mod nrc;
pub mod number;

pub use number::*;
