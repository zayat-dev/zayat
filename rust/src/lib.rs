//! Myanmar public data & text tools for developers. Early development.

const MM: [char; 10] = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'];

/// Convert Arabic digits (0-9) to Myanmar digits (၀-၉).
pub fn to_myanmar_digits(input: &str) -> String {
    input
        .chars()
        .map(|c| c.to_digit(10).filter(|_| c.is_ascii_digit()).map_or(c, |d| MM[d as usize]))
        .collect()
}

/// Convert Myanmar digits (၀-၉) to Arabic digits (0-9).
pub fn to_arabic_digits(input: &str) -> String {
    input
        .chars()
        .map(|c| MM.iter().position(|&m| m == c).map_or(c, |i| char::from(b'0' + i as u8)))
        .collect()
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
