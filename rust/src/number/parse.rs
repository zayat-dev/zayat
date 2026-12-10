use super::digits::myanmar_digit_value;
use super::vocab::{DIGIT_WORDS, DIGIT_WORD_VARIANTS, HALF, UNITS};
use std::fmt;

/// Why [`parse_burmese_amount`] rejected its input.
#[derive(Debug, Clone, PartialEq, Eq)]
#[non_exhaustive]
pub enum ParseAmountError {
    /// The text is empty or only whitespace.
    Empty,
    /// Text that is not a number, unit or ခွဲ, starting at this byte offset of the normalized input.
    UnexpectedText(usize),
    /// A digit run such as `1,23` or `5.` is not a valid number.
    MalformedNumber,
    /// The words do not form an amount, e.g. units out of order (`၅သောင်း၂သိန်း`).
    Invalid,
    /// The amount is not a whole number, e.g. `၁.၅`.
    NotWhole,
    /// The amount does not fit in a `u64`.
    TooLarge,
}

impl fmt::Display for ParseAmountError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Empty => f.write_str("empty amount"),
            Self::UnexpectedText(at) => write!(f, "unexpected text at byte {at}"),
            Self::MalformedNumber => f.write_str("malformed number"),
            Self::Invalid => f.write_str("not a valid amount"),
            Self::NotWhole => f.write_str("amount is not a whole number"),
            Self::TooLarge => f.write_str("amount is too large"),
        }
    }
}

impl std::error::Error for ParseAmountError {}

type Result<T> = std::result::Result<T, ParseAmountError>;

#[derive(Debug, Clone, Copy)]
enum Token {
    /// `int / 10^scale`
    Count {
        int: u128,
        scale: u32,
    },
    Unit(u32),
    Half,
}

/// Parse a Burmese amount written with digits and/or words.
///
/// Accepts Myanmar or Arabic digits (with optional thousands commas and decimals),
/// digit words (ငါး, ခုနစ်/ခုနှစ် …), units ဆယ် ရာ ထောင် သောင်း သိန်း သန်း ကုဋေ in
/// plain or combining form, and ခွဲ ("and a half" of the unit before it).
/// Whitespace is ignored.
///
/// ```
/// use zayat::parse_burmese_amount;
/// assert_eq!(parse_burmese_amount("၅သိန်း"), Ok(500_000));
/// assert_eq!(parse_burmese_amount("၂သောင်းခွဲ"), Ok(25_000));
/// assert_eq!(parse_burmese_amount("ငါးသောင်းနှစ်ထောင်"), Ok(52_000));
/// assert_eq!(parse_burmese_amount("သိန်း ၁၅၀"), Ok(15_000_000));
/// assert_eq!(parse_burmese_amount("သိန်းငါးဆယ်"), Ok(5_000_000));
/// assert!(parse_burmese_amount("၁.၅").is_err());
/// ```
pub fn parse_burmese_amount(text: &str) -> Result<u64> {
    let tokens = tokenize(text)?;
    let value = match tokens.as_slice() {
        [] => return Err(ParseAmountError::Empty),
        // Unit-first style: သိန်း၁၅၀ = 150 × 10^5, သိန်းငါးဆယ် = 50 × 10^5.
        [Token::Unit(power), rest @ ..] if *power >= 5 && is_unit_first_count(rest) => {
            count_times_unit(rest, *power)?
        }
        _ => expr(&tokens)?,
    };
    u64::try_from(value).map_err(|_| ParseAmountError::TooLarge)
}

fn words() -> Vec<(&'static str, Token)> {
    let count = |i: u8| Token::Count {
        int: i.into(),
        scale: 0,
    };
    let mut w: Vec<(&str, Token)> = Vec::new();
    w.extend(
        DIGIT_WORDS
            .iter()
            .enumerate()
            .map(|(i, s)| (*s, count(i as u8))),
    );
    w.extend(DIGIT_WORD_VARIANTS.iter().map(|(s, i)| (*s, count(*i))));
    for u in &UNITS {
        w.push((u.plain, Token::Unit(u.power)));
        w.push((u.combining, Token::Unit(u.power)));
    }
    w.push((HALF, Token::Half));
    // Longest first, so ရာ့ wins over ရာ and ခုနှစ် over နှစ်.
    w.sort_by_key(|(s, _)| std::cmp::Reverse(s.len()));
    w
}

fn ascii_digit(c: char) -> Option<u8> {
    if c.is_ascii_digit() {
        Some(c as u8 - b'0')
    } else {
        myanmar_digit_value(c)
    }
}

fn tokenize(input: &str) -> Result<Vec<Token>> {
    // Ignore whitespace (incl. zero-width space); put asat + dot below into canonical order.
    let text: String = input
        .chars()
        .filter(|c| !c.is_whitespace() && *c != '\u{200B}')
        .collect::<String>()
        .replace("\u{103A}\u{1037}", "\u{1037}\u{103A}");
    let words = words();
    let mut tokens = Vec::new();
    let mut i = 0;
    'outer: while i < text.len() {
        let rest = &text[i..];
        if rest.chars().next().and_then(ascii_digit).is_some() {
            let len = rest
                .char_indices()
                .find(|(_, c)| ascii_digit(*c).is_none() && *c != ',' && *c != '.')
                .map_or(rest.len(), |(j, _)| j);
            tokens.push(parse_number(&rest[..len])?);
            i += len;
            continue;
        }
        for (word, token) in &words {
            if rest.starts_with(word) {
                tokens.push(*token);
                i += word.len();
                continue 'outer;
            }
        }
        return Err(ParseAmountError::UnexpectedText(i));
    }
    Ok(tokens)
}

/// Parses a digit run: `\d+` or `\d{1,3}(,\d{3})+`, optionally followed by `.\d+`.
fn parse_number(run: &str) -> Result<Token> {
    let bad = ParseAmountError::MalformedNumber;
    let (whole, frac) = match run.split_once('.') {
        Some((w, f)) => (w, Some(f)),
        None => (run, None),
    };
    let groups: Vec<&str> = whole.split(',').collect();
    let grouped_ok = groups.len() == 1
        || (matches!(groups[0].chars().count(), 1..=3)
            && groups[1..].iter().all(|g| g.chars().count() == 3));
    let frac_ok = frac.is_none_or(|f| !f.is_empty() && !f.contains(['.', ',']));
    if !grouped_ok || !frac_ok || groups.iter().any(|g| g.is_empty()) {
        return Err(bad);
    }
    let mut int: u128 = 0;
    let mut scale = 0u32;
    for c in whole
        .chars()
        .filter(|c| *c != ',')
        .chain(frac.unwrap_or("").chars())
    {
        let d = ascii_digit(c).ok_or(ParseAmountError::MalformedNumber)?;
        int = int
            .checked_mul(10)
            .and_then(|v| v.checked_add(d.into()))
            .ok_or(ParseAmountError::TooLarge)?;
    }
    if let Some(f) = frac {
        scale = f.chars().count() as u32;
    }
    Ok(Token::Count { int, scale })
}

fn pow10(power: u32) -> Result<u128> {
    10u128.checked_pow(power).ok_or(ParseAmountError::TooLarge)
}

/// count × 10^power, which must be a whole number.
fn scale_count(t: &Token, power: u32) -> Result<u128> {
    let Token::Count { int, scale, .. } = *t else {
        return Err(ParseAmountError::Invalid);
    };
    let num = int
        .checked_mul(pow10(power)?)
        .ok_or(ParseAmountError::TooLarge)?;
    let den = pow10(scale)?;
    if num % den != 0 {
        return Err(ParseAmountError::NotWhole);
    }
    Ok(num / den)
}

/// After a leading သိန်း/သန်း/ကုဋေ, is the rest a count for it?
/// A count is digits, or words using units up to ထောင် (ငါးဆယ်, နှစ်ရာ …).
/// Otherwise (e.g. သိန်းငါးသောင်း, သိန်းခွဲ) the bare unit means one of it.
fn is_unit_first_count(rest: &[Token]) -> bool {
    !rest.is_empty()
        && rest
            .iter()
            .all(|t| matches!(t, Token::Count { .. }) || matches!(t, Token::Unit(p) if *p <= 3))
}

/// count × 10^power, where count is one number token or a spelled-out expression.
fn count_times_unit(count: &[Token], power: u32) -> Result<u128> {
    match count {
        [t @ Token::Count { .. }] => scale_count(t, power),
        _ => expr(count)?
            .checked_mul(pow10(power)?)
            .ok_or(ParseAmountError::TooLarge),
    }
}

fn expr(tokens: &[Token]) -> Result<u128> {
    // Split at the last occurrence of the largest unit.
    let mut split: Option<(usize, u32)> = None;
    for (i, t) in tokens.iter().enumerate() {
        if let Token::Unit(p) = *t {
            if split.is_none_or(|(_, best)| p >= best) {
                split = Some((i, p));
            }
        }
    }

    let Some((at, power)) = split else {
        return match tokens {
            [t @ Token::Count { .. }] => scale_count(t, 0),
            _ => Err(ParseAmountError::Invalid),
        };
    };

    let unit = pow10(power)?;
    let left = &tokens[..at];
    let mut right = &tokens[at + 1..];
    let half = matches!(right.first(), Some(Token::Half));
    if half {
        right = &right[1..];
    }

    let mut value = match left {
        [] => unit, // ထောင့်ငါးရာ: a bare unit means one of it
        // A count before the unit: ၅သိန်း, or spelled out as in ငါးဆယ်သိန်း, တစ်ဆယ့်နှစ်ကုဋေ.
        [Token::Count { .. }] => count_times_unit(left, power)?,
        _ => {
            let max_left_unit = left
                .iter()
                .filter_map(|t| {
                    if let Token::Unit(p) = t {
                        Some(*p)
                    } else {
                        None
                    }
                })
                .max()
                .unwrap_or(0);
            if !(power == 7 || (power >= 5 && max_left_unit <= 3)) {
                return Err(ParseAmountError::Invalid);
            }
            count_times_unit(left, power)?
        }
    };

    if half {
        if !right.is_empty() {
            return Err(ParseAmountError::Invalid);
        }
        return value
            .checked_add(unit / 2)
            .ok_or(ParseAmountError::TooLarge);
    }
    if !right.is_empty() {
        let rest = expr(right)?;
        if rest >= unit {
            return Err(ParseAmountError::Invalid);
        }
        value = value.checked_add(rest).ok_or(ParseAmountError::TooLarge)?;
    }
    Ok(value)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::to_burmese_words;

    #[test]
    fn round_trips_words() {
        for n in (0..=200_000u64).chain((0..2_000).map(|i| i * 7_919_993_771)) {
            assert_eq!(parse_burmese_amount(&to_burmese_words(n)), Ok(n), "n = {n}");
        }
    }

    #[test]
    fn errors() {
        assert_eq!(parse_burmese_amount("  "), Err(ParseAmountError::Empty));
        assert_eq!(parse_burmese_amount("၁.၅"), Err(ParseAmountError::NotWhole));
        assert_eq!(
            parse_burmese_amount("1,23"),
            Err(ParseAmountError::MalformedNumber)
        );
        assert_eq!(
            parse_burmese_amount("၅abc"),
            Err(ParseAmountError::UnexpectedText(3))
        );
        assert_eq!(
            parse_burmese_amount("၂၀၀၀၀၀ကုဋေကုဋေ"),
            Err(ParseAmountError::TooLarge)
        );
    }
}
