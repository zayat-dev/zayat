const MM: [char; 10] = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'];

/// Convert Arabic digits (0-9) to Myanmar digits (၀-၉).
pub fn to_myanmar_digits(input: &str) -> String {
    input
        .chars()
        .map(|c| {
            if c.is_ascii_digit() {
                MM[(c as u8 - b'0') as usize]
            } else {
                c
            }
        })
        .collect()
}

/// Convert Myanmar digits (၀-၉) to Arabic digits (0-9).
pub fn to_arabic_digits(input: &str) -> String {
    input
        .chars()
        .map(|c| myanmar_digit_value(c).map_or(c, |d| char::from(b'0' + d)))
        .collect()
}

/// The value of a Myanmar digit (၀-၉), or `None`.
pub(crate) fn myanmar_digit_value(c: char) -> Option<u8> {
    MM.iter().position(|&m| m == c).map(|i| i as u8)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trip() {
        assert_eq!(to_myanmar_digits("2026"), "၂၀၂၆");
        assert_eq!(to_arabic_digits("၁၂၃"), "123");
        assert_eq!(to_arabic_digits(&to_myanmar_digits("Room 42")), "Room 42");
    }
}
