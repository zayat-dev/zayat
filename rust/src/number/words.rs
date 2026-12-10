use super::vocab::{DIGIT_WORDS, UNITS};

const KUDE: u64 = 10_000_000; // ကုဋေ, 10^7

/// Spell a non-negative integer in Burmese words.
///
/// Units: ဆယ် ရာ ထောင် သောင်း သိန်း သန်း ကုဋေ. A unit takes its combining form
/// (ဆယ့် ရာ့ ထောင့်) when another non-zero digit follows it. Above ကုဋေ, the
/// count of ကုဋေ is itself spelled out: 10^8 → တစ်ဆယ်ကုဋေ.
///
/// ```
/// assert_eq!(zayat::to_burmese_words(52000), "ငါးသောင်းနှစ်ထောင်");
/// assert_eq!(zayat::to_burmese_words(15), "တစ်ဆယ့်ငါး");
/// ```
pub fn to_burmese_words(n: u64) -> String {
    if n == 0 {
        return DIGIT_WORDS[0].to_string();
    }
    let mut out = String::new();
    spell(n, &mut out);
    out
}

fn spell(n: u64, out: &mut String) {
    if n >= KUDE {
        spell(n / KUDE, out);
        out.push_str(UNITS[6].plain);
        let rest = n % KUDE;
        if rest > 0 {
            below_kude(rest, out);
        }
    } else {
        below_kude(n, out);
    }
}

/// 1 ≤ n < 10^7
fn below_kude(n: u64, out: &mut String) {
    for power in (0..=6u32).rev() {
        let scale = 10u64.pow(power);
        let digit = (n / scale % 10) as usize;
        if digit == 0 {
            continue;
        }
        out.push_str(DIGIT_WORDS[digit]);
        if power > 0 {
            let unit = &UNITS[power as usize - 1];
            out.push_str(if n.is_multiple_of(scale) {
                unit.plain
            } else {
                unit.combining
            });
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn largest_u64() {
        // Must not panic or overflow.
        assert!(!to_burmese_words(u64::MAX).is_empty());
    }
}
