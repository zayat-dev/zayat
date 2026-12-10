package number

import "strings"

// Myanmar digits ၀-၉ are U+1040–U+1049, encoded in UTF-8 as E1 81 80–89.
const (
	mmLead0 = 0xE1
	mmLead1 = 0x81
	mmZero  = 0x80
)

// ToMyanmarDigits converts Arabic digits (0-9) in s to Myanmar digits (၀-၉).
// All other text, including invalid UTF-8, is left unchanged.
func ToMyanmarDigits(s string) string {
	var b strings.Builder
	b.Grow(len(s))
	for i := 0; i < len(s); i++ {
		c := s[i]
		if c >= '0' && c <= '9' {
			b.WriteByte(mmLead0)
			b.WriteByte(mmLead1)
			b.WriteByte(mmZero + (c - '0'))
		} else {
			b.WriteByte(c)
		}
	}
	return b.String()
}

// ToArabicDigits converts Myanmar digits (၀-၉) in s to Arabic digits (0-9).
// All other text, including invalid UTF-8, is left unchanged.
func ToArabicDigits(s string) string {
	var b strings.Builder
	b.Grow(len(s))
	for i := 0; i < len(s); i++ {
		if i+2 < len(s) && s[i] == mmLead0 && s[i+1] == mmLead1 && s[i+2] >= mmZero && s[i+2] <= mmZero+9 {
			b.WriteByte('0' + (s[i+2] - mmZero))
			i += 2
		} else {
			b.WriteByte(s[i])
		}
	}
	return b.String()
}

// digitValue is the value of an Arabic or Myanmar digit.
func digitValue(r rune) (int64, bool) {
	switch {
	case r >= '0' && r <= '9':
		return int64(r - '0'), true
	case r >= '၀' && r <= '၉':
		return int64(r - '၀'), true
	}
	return 0, false
}
