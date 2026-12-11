//! Parse, validate and format Myanmar NRC (National Registration Card) numbers,
//! and list states, townships and citizenship types for form inputs.
//!
//! ```
//! use zayat::nrc::{self, Lang, Nrc};
//!
//! let n = nrc::parse("12/OuKaTa(N)123456").unwrap();
//! assert_eq!(n, Nrc {
//!     state: 12,
//!     township: "ဥကတ".into(),
//!     citizenship: "နိုင်".into(),
//!     number: "123456".into(),
//! });
//! assert_eq!(nrc::format(&n, Lang::Mm).unwrap(), "၁၂/ဥကတ(နိုင်)၁၂၃၄၅၆");
//!
//! // An English code that fits several Burmese codes is never guessed.
//! let err = nrc::parse("13/MaYaNa(N)123456").unwrap_err();
//! assert_eq!(err.code(), "AMBIGUOUS_TOWNSHIP");
//! assert_eq!(err.candidates(), ["မယန", "မရန"]);
//! ```
//!
//! The township table is generated from `data/nrc/townships.json`.

mod data;

use crate::number::digits::myanmar_digit_value;
use crate::number::to_myanmar_digits;
use data::{LETTERS, TOWNSHIPS};
use std::fmt;

pub use data::RETRIEVED;

const STATES: u8 = 14;

/// A parsed NRC. Codes are kept in Burmese, the form printed on the card.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct Nrc {
    /// 1–14.
    pub state: u8,
    /// Burmese township code, e.g. `ဥကတ`.
    pub township: String,
    /// Burmese citizenship type, e.g. `နိုင်`.
    pub citizenship: String,
    /// Six ASCII digits, leading zeros kept, e.g. `012345`.
    pub number: String,
}

/// Output language of [`format`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Lang {
    En,
    Mm,
}

/// Why an NRC was rejected (or, for [`Error::DisputedTownship`], flagged).
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
#[non_exhaustive]
pub enum Error {
    /// Not shaped like `state/township(type)number`.
    InvalidFormat,
    /// State is not 1–14.
    UnknownState,
    /// The township code is not known for this state (dropped codes included).
    UnknownTownship,
    /// An English township code fits several Burmese codes.
    AmbiguousTownship { candidates: Vec<String> },
    /// The township code is disputed (only from [`validate`]).
    DisputedTownship,
    /// The citizenship type is not one of [`citizenships`].
    UnknownCitizenship,
    /// The number is not exactly 6 digits.
    InvalidNumber,
}

impl Error {
    /// The language-independent error code, e.g. `"AMBIGUOUS_TOWNSHIP"`.
    pub fn code(&self) -> &'static str {
        match self {
            Self::InvalidFormat => "INVALID_FORMAT",
            Self::UnknownState => "UNKNOWN_STATE",
            Self::UnknownTownship => "UNKNOWN_TOWNSHIP",
            Self::AmbiguousTownship { .. } => "AMBIGUOUS_TOWNSHIP",
            Self::DisputedTownship => "DISPUTED_TOWNSHIP",
            Self::UnknownCitizenship => "UNKNOWN_CITIZENSHIP",
            Self::InvalidNumber => "INVALID_NUMBER",
        }
    }

    /// For [`Error::AmbiguousTownship`], the Burmese codes the English code fits; otherwise empty.
    pub fn candidates(&self) -> &[String] {
        match self {
            Self::AmbiguousTownship { candidates } => candidates,
            _ => &[],
        }
    }
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let msg = match self {
            Self::InvalidFormat => "not an NRC: expected state/township(type)number",
            Self::UnknownState => "unknown NRC state: expected 1-14",
            Self::UnknownTownship => "unknown NRC township code for this state",
            Self::AmbiguousTownship { candidates } => {
                return write!(
                    f,
                    "English NRC township code fits several Burmese codes: {}",
                    candidates.join(", ")
                )
            }
            Self::DisputedTownship => "NRC township code is disputed",
            Self::UnknownCitizenship => "unknown NRC citizenship type",
            Self::InvalidNumber => "NRC number must be 6 digits",
        };
        f.write_str(msg)
    }
}

impl std::error::Error for Error {}

/// Outcome of [`validate`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Status {
    Valid,
    /// Valid, but the township code is disputed.
    ValidWithWarning,
    Invalid,
}

impl Status {
    /// `"valid"`, `"valid_with_warning"` or `"invalid"`.
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Valid => "valid",
            Self::ValidWithWarning => "valid_with_warning",
            Self::Invalid => "invalid",
        }
    }
}

/// Result of [`validate`].
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct Validation {
    pub status: Status,
    /// `None` when valid; [`Error::DisputedTownship`] for a warning; otherwise why it is invalid.
    pub reason: Option<Error>,
    /// The parsed NRC, or `None` when invalid.
    pub nrc: Option<Nrc>,
}

/// Options for [`validate`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash)]
pub struct Options {
    /// Reject disputed township codes instead of warning.
    pub strict: bool,
}

/// An NRC state number for a form dropdown.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct State {
    pub state: u8,
    /// The number in Arabic digits, e.g. `12`.
    pub en: String,
    /// The number in Myanmar digits, e.g. `၁၂`.
    pub mm: String,
}

/// Whether a township code is confirmed by independent sources.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum TownshipStatus {
    Confirmed,
    Disputed,
}

impl TownshipStatus {
    /// `"confirmed"` or `"disputed"`.
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Confirmed => "confirmed",
            Self::Disputed => "disputed",
        }
    }
}

/// A township code for a form dropdown.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Township {
    /// Burmese code, e.g. `ဥကတ`.
    pub mm: &'static str,
    /// Canonical English code, e.g. `OuKaTa`.
    pub en: &'static str,
    pub status: TownshipStatus,
}

/// A citizenship type.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Citizenship {
    /// Burmese form, e.g. `နိုင်`.
    pub mm: &'static str,
    /// English letter, e.g. `N`.
    pub en: &'static str,
}

const CITIZENSHIPS: &[Citizenship] = &[
    Citizenship {
        mm: "နိုင်", en: "N"
    },
    Citizenship {
        mm: "ဧည့်", en: "E"
    },
    Citizenship {
        mm: "ပြု", en: "P"
    },
];

type Row = (u8, &'static str, &'static str, bool);

fn state_rows(state: u8) -> Result<impl Iterator<Item = &'static Row>, Error> {
    if !(1..=STATES).contains(&state) {
        return Err(Error::UnknownState);
    }
    Ok(TOWNSHIPS.iter().filter(move |r| r.0 == state))
}

/// Whitespace (Unicode White_Space) and zero-width characters, which input may contain anywhere.
fn is_ignorable(c: char) -> bool {
    matches!(
        c,
        '\u{9}'..='\u{d}'
            | ' '
            | '\u{85}'
            | '\u{a0}'
            | '\u{1680}'
            | '\u{2000}'..='\u{200d}'
            | '\u{2028}'
            | '\u{2029}'
            | '\u{202f}'
            | '\u{205f}'
            | '\u{2060}'
            | '\u{3000}'
            | '\u{feff}'
    )
}

/// Drop ignorable characters; full-width ( ) / become ASCII.
fn normalize(text: &str) -> Vec<char> {
    text.chars()
        .filter(|&c| !is_ignorable(c))
        .map(|c| match c {
            '\u{ff08}' => '(',
            '\u{ff09}' => ')',
            '\u{ff0f}' => '/',
            c => c,
        })
        .collect()
}

/// Arabic or Myanmar digits (mixed) to ASCII digits, or `None` if anything else is present.
fn read_digits(s: &[char]) -> Option<String> {
    s.iter()
        .map(|&c| {
            if c.is_ascii_digit() {
                Some(c)
            } else {
                myanmar_digit_value(c).map(|d| char::from(b'0' + d))
            }
        })
        .collect()
}

/// The index of `c` if it occurs exactly once.
fn only(s: &[char], c: char) -> Option<usize> {
    let mut found = s
        .iter()
        .enumerate()
        .filter(|(_, &x)| x == c)
        .map(|(i, _)| i);
    match (found.next(), found.next()) {
        (Some(i), None) => Some(i),
        _ => None,
    }
}

/// Letters U+1000–U+102A, and MYANMAR DIGIT ZERO, a common typo for the letter WA.
fn is_burmese_letter(c: char) -> bool {
    ('\u{1000}'..='\u{102a}').contains(&c) || c == '\u{1040}'
}

/// Can the English code `en` be read as the Burmese code `mm`, one syllable per letter?
fn spells(en: &[u8], mm: &str) -> bool {
    fn go(en: &[u8], letters: &[char]) -> bool {
        let Some((first, rest)) = letters.split_first() else {
            return en.is_empty();
        };
        let spellings = LETTERS
            .iter()
            .find(|(c, _)| c == first)
            .map_or(&[][..], |(_, s)| *s);
        spellings.iter().any(|s| {
            en.len() >= s.len()
                && en[..s.len()].eq_ignore_ascii_case(s.as_bytes())
                && go(&en[s.len()..], rest)
        })
    }
    go(en, &mm.chars().collect::<Vec<_>>())
}

fn find_township(state: u8, code: &[char]) -> Result<&'static Row, Error> {
    let rows = state_rows(state)?;
    if !code.is_empty() && code.iter().all(|&c| is_burmese_letter(c)) {
        let mm: String = code
            .iter()
            .map(|&c| if c == '\u{1040}' { '\u{101d}' } else { c })
            .collect();
        let mut rows = rows;
        return rows.find(|r| r.1 == mm).ok_or(Error::UnknownTownship);
    }
    if !code.is_empty() && code.iter().all(char::is_ascii_alphabetic) {
        let en: String = code.iter().collect();
        let matches: Vec<&Row> = rows.filter(|r| spells(en.as_bytes(), r.1)).collect();
        return match matches.as_slice() {
            [] => Err(Error::UnknownTownship),
            [row] => Ok(row),
            many => Err(Error::AmbiguousTownship {
                candidates: many.iter().map(|r| r.1.to_string()).collect(),
            }),
        };
    }
    Err(Error::InvalidFormat)
}

fn find_citizenship(s: &[char]) -> Result<&'static Citizenship, Error> {
    let text: String = s.iter().collect();
    // Marks in canonical order: dot below before asat, i before u.
    let mm = text
        .replace("\u{103a}\u{1037}", "\u{1037}\u{103a}")
        .replace("\u{102f}\u{102d}", "\u{102d}\u{102f}");
    let ascii = !s.is_empty() && s.iter().all(char::is_ascii_alphabetic);
    CITIZENSHIPS
        .iter()
        .find(|c| c.mm == mm || (ascii && c.en.eq_ignore_ascii_case(&text)))
        .ok_or(Error::UnknownCitizenship)
}

/// Returns the NRC and whether its township code is disputed.
fn read(text: &str) -> Result<(Nrc, bool), Error> {
    let s = normalize(text);
    let (Some(slash), Some(open), Some(close)) = (only(&s, '/'), only(&s, '('), only(&s, ')'))
    else {
        return Err(Error::InvalidFormat);
    };
    if !(slash < open && open < close) {
        return Err(Error::InvalidFormat);
    }
    let state = read_digits(&s[..slash])
        .filter(|d| (1..=2).contains(&d.len()))
        .ok_or(Error::InvalidFormat)?;
    let state: u8 = state.parse().map_err(|_| Error::InvalidFormat)?;
    let code = &s[slash + 1..open];
    if code.is_empty() {
        return Err(Error::InvalidFormat);
    }
    let township = find_township(state, code)?;
    let citizenship = find_citizenship(&s[open + 1..close])?;
    let number = read_digits(&s[close + 1..])
        .filter(|d| d.len() == 6)
        .ok_or(Error::InvalidNumber)?;
    let nrc = Nrc {
        state,
        township: township.1.to_string(),
        citizenship: citizenship.mm.to_string(),
        number,
    };
    Ok((nrc, township.3))
}

/// Parse an NRC written in Burmese or English.
///
/// Accepts Myanmar, Arabic or mixed digits, whitespace and zero-width characters
/// anywhere, full-width `( ) /`, any case and any accepted romanization of the
/// township code (`UKaTa`, `OuKaTa`), and `၀` typed for `ဝ` in a Burmese township
/// code. Disputed township codes are accepted; dropped ones are not.
///
/// An English township code that fits several Burmese codes (13/MaYaNa = မယန or
/// မရန) returns [`Error::AmbiguousTownship`] with the candidates; it is never guessed.
pub fn parse(text: &str) -> Result<Nrc, Error> {
    read(text).map(|(nrc, _)| nrc)
}

/// Check an NRC without failing.
///
/// By default a disputed township code gives [`Status::ValidWithWarning`] (reason
/// [`Error::DisputedTownship`]); with `strict` it is [`Status::Invalid`]. Validity
/// means the format and codes are known: it says nothing about whether a card was issued.
///
/// ```
/// use zayat::nrc::{self, Options, Status};
/// let v = nrc::validate("13/MaNaTa(N)123456", Options::default());
/// assert_eq!(v.status, Status::ValidWithWarning);
/// let v = nrc::validate("13/MaNaTa(N)123456", Options { strict: true });
/// assert_eq!(v.status, Status::Invalid);
/// ```
pub fn validate(text: &str, options: Options) -> Validation {
    match read(text) {
        Ok((nrc, false)) => Validation {
            status: Status::Valid,
            reason: None,
            nrc: Some(nrc),
        },
        Ok((_, true)) if options.strict => Validation {
            status: Status::Invalid,
            reason: Some(Error::DisputedTownship),
            nrc: None,
        },
        Ok((nrc, true)) => Validation {
            status: Status::ValidWithWarning,
            reason: Some(Error::DisputedTownship),
            nrc: Some(nrc),
        },
        Err(e) => Validation {
            status: Status::Invalid,
            reason: Some(e),
            nrc: None,
        },
    }
}

/// Format an NRC in canonical Burmese or English form.
///
/// Fails if a field is not valid: `township` and `citizenship` must be Burmese,
/// `number` six ASCII digits.
pub fn format(nrc: &Nrc, lang: Lang) -> Result<String, Error> {
    let township = state_rows(nrc.state)?
        .find(|r| r.1 == nrc.township)
        .ok_or(Error::UnknownTownship)?;
    let citizenship = CITIZENSHIPS
        .iter()
        .find(|c| c.mm == nrc.citizenship)
        .ok_or(Error::UnknownCitizenship)?;
    if nrc.number.len() != 6 || !nrc.number.bytes().all(|b| b.is_ascii_digit()) {
        return Err(Error::InvalidNumber);
    }
    Ok(match lang {
        Lang::En => format!(
            "{}/{}({}){}",
            nrc.state, township.2, citizenship.en, nrc.number
        ),
        Lang::Mm => format!(
            "{}/{}({}){}",
            to_myanmar_digits(&nrc.state.to_string()),
            township.1,
            citizenship.mm,
            to_myanmar_digits(&nrc.number)
        ),
    })
}

/// NRC state numbers 1–14 for a form dropdown.
pub fn states() -> Vec<State> {
    (1..=STATES)
        .map(|state| State {
            state,
            en: state.to_string(),
            mm: to_myanmar_digits(&state.to_string()),
        })
        .collect()
}

/// Township codes of a state for a form dropdown, in Burmese alphabetical order.
/// Confirmed codes only, unless `include_disputed`.
pub fn townships(state: u8, include_disputed: bool) -> Result<Vec<Township>, Error> {
    Ok(state_rows(state)?
        .filter(|r| include_disputed || !r.3)
        .map(|r| Township {
            mm: r.1,
            en: r.2,
            status: if r.3 {
                TownshipStatus::Disputed
            } else {
                TownshipStatus::Confirmed
            },
        })
        .collect())
}

/// Supported citizenship types: နိုင် (N), ဧည့် (E), ပြု (P).
pub fn citizenships() -> &'static [Citizenship] {
    CITIZENSHIPS
}
