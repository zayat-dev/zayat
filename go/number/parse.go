package number

import (
	"errors"
	"fmt"
	"math/big"
	"sort"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Errors returned by ParseBurmeseAmount. Test for them with errors.Is.
var (
	// ErrEmpty: the text is empty or only whitespace.
	ErrEmpty = errors.New("number: empty amount")
	// ErrUnexpectedText: text that is not a number, unit or ခွဲ. The returned
	// error wraps it and gives the byte offset in the normalized input.
	ErrUnexpectedText = errors.New("number: unexpected text")
	// ErrMalformedNumber: a digit run such as "1,23" or "5." is not a valid number.
	ErrMalformedNumber = errors.New("number: malformed number")
	// ErrInvalid: the words do not form an amount, e.g. units out of order (၅သောင်း၂သိန်း).
	ErrInvalid = errors.New("number: not a valid amount")
	// ErrNotWhole: the amount is not a whole number, e.g. ၁.၅.
	ErrNotWhole = errors.New("number: amount is not a whole number")
	// ErrTooLarge: the amount does not fit in a uint64.
	ErrTooLarge = errors.New("number: amount is too large")
)

type tokenKind uint8

const (
	tokCount tokenKind = iota // value / 10^scale
	tokUnit                   // 10^power
	tokHalf                   // ခွဲ
)

type token struct {
	kind  tokenKind
	value *big.Int // tokCount; never mutated
	scale uint32   // tokCount
	power uint32   // tokUnit
}

type word struct {
	text string
	tok  token
}

// wordList holds every word the parser knows, longest first,
// so ရာ့ wins over ရာ and ခုနှစ် over နှစ်.
var wordList = func() []word {
	count := func(i int64) token { return token{kind: tokCount, value: big.NewInt(i)} }
	var w []word
	for i, s := range digitWords {
		w = append(w, word{s, count(int64(i))})
	}
	for _, v := range digitWordVariants {
		w = append(w, word{v.word, count(v.value)})
	}
	for _, u := range units {
		w = append(w, word{u.plain, token{kind: tokUnit, power: u.power}})
		w = append(w, word{u.combining, token{kind: tokUnit, power: u.power}})
	}
	w = append(w, word{half, token{kind: tokHalf}})
	sort.SliceStable(w, func(a, b int) bool { return len(w[a].text) > len(w[b].text) })
	return w
}()

// Intermediate values are limited to 128 bits, like the Rust implementation.
func fits(x *big.Int) bool { return x.BitLen() <= 128 }

var ten = big.NewInt(10)

// ParseBurmeseAmount parses a Burmese amount written with digits and/or words.
//
// It accepts Myanmar or Arabic digits (with optional thousands commas and
// decimals), digit words (ငါး, ခုနစ်/ခုနှစ် …), units ဆယ် ရာ ထောင် သောင်း သိန်း
// သန်း ကုဋေ in plain or combining form, and ခွဲ ("and a half" of the unit
// before it). Whitespace is ignored.
//
// A leading သိန်း, သန်း or ကုဋေ followed by a count multiplies it:
// "သိန်း ၁၅၀" is 15,000,000.
//
// Errors wrap one of ErrEmpty, ErrUnexpectedText, ErrMalformedNumber,
// ErrInvalid, ErrNotWhole or ErrTooLarge.
func ParseBurmeseAmount(s string) (uint64, error) {
	tokens, err := tokenize(s)
	if err != nil {
		return 0, err
	}
	if len(tokens) == 0 {
		return 0, ErrEmpty
	}
	var v *big.Int
	if first := tokens[0]; first.kind == tokUnit && first.power >= 5 && isUnitFirstCount(tokens[1:]) {
		// Unit-first style: သိန်း၁၅၀ = 150 × 10^5, သိန်းငါးဆယ် = 50 × 10^5.
		v, err = countTimesUnit(tokens[1:], first.power)
	} else {
		v, err = expr(tokens)
	}
	if err != nil {
		return 0, err
	}
	if !v.IsUint64() {
		return 0, ErrTooLarge
	}
	return v.Uint64(), nil
}

func tokenize(input string) ([]token, error) {
	// Ignore whitespace (incl. zero-width space); put asat + dot below into canonical order.
	var b strings.Builder
	for _, r := range input {
		if !unicode.IsSpace(r) && r != '​' {
			b.WriteRune(r)
		}
	}
	text := strings.ReplaceAll(b.String(), "့်", "့်")

	var tokens []token
	i := 0
outer:
	for i < len(text) {
		rest := text[i:]
		if r, _ := utf8.DecodeRuneInString(rest); isDigit(r) {
			n := len(rest)
			for j, c := range rest {
				if !isDigit(c) && c != ',' && c != '.' {
					n = j
					break
				}
			}
			t, err := parseNumber(rest[:n])
			if err != nil {
				return nil, err
			}
			tokens = append(tokens, t)
			i += n
			continue
		}
		for _, w := range wordList {
			if strings.HasPrefix(rest, w.text) {
				tokens = append(tokens, w.tok)
				i += len(w.text)
				continue outer
			}
		}
		return nil, fmt.Errorf("%w at byte %d", ErrUnexpectedText, i)
	}
	return tokens, nil
}

func isDigit(r rune) bool {
	_, ok := digitValue(r)
	return ok
}

// parseNumber parses a digit run: \d+ or \d{1,3}(,\d{3})+, optionally followed by .\d+.
func parseNumber(run string) (token, error) {
	whole, frac, hasFrac := strings.Cut(run, ".")
	groups := strings.Split(whole, ",")
	groupedOK := len(groups) == 1
	if !groupedOK {
		n := utf8.RuneCountInString(groups[0])
		groupedOK = n >= 1 && n <= 3
		for _, g := range groups[1:] {
			groupedOK = groupedOK && utf8.RuneCountInString(g) == 3
		}
	}
	fracOK := !hasFrac || (frac != "" && !strings.ContainsAny(frac, ".,"))
	if !groupedOK || !fracOK {
		return token{}, ErrMalformedNumber
	}
	for _, g := range groups {
		if g == "" {
			return token{}, ErrMalformedNumber
		}
	}
	v := new(big.Int)
	for _, c := range strings.Join(groups, "") + frac {
		d, ok := digitValue(c)
		if !ok {
			return token{}, ErrMalformedNumber
		}
		v.Mul(v, ten).Add(v, big.NewInt(d))
		if !fits(v) {
			return token{}, ErrTooLarge
		}
	}
	return token{kind: tokCount, value: v, scale: uint32(utf8.RuneCountInString(frac))}, nil
}

func pow10(power uint32) (*big.Int, error) {
	if power > 38 { // 10^39 does not fit in 128 bits
		return nil, ErrTooLarge
	}
	return new(big.Int).Exp(ten, big.NewInt(int64(power)), nil), nil
}

// mul returns a × b, or ErrTooLarge if it does not fit in 128 bits.
func mul(a, b *big.Int) (*big.Int, error) {
	v := new(big.Int).Mul(a, b)
	if !fits(v) {
		return nil, ErrTooLarge
	}
	return v, nil
}

// add returns a + b, or ErrTooLarge if it does not fit in 128 bits.
func add(a, b *big.Int) (*big.Int, error) {
	v := new(big.Int).Add(a, b)
	if !fits(v) {
		return nil, ErrTooLarge
	}
	return v, nil
}

// scaleCount returns count × 10^power, which must be a whole number.
func scaleCount(t token, power uint32) (*big.Int, error) {
	if t.kind != tokCount {
		return nil, ErrInvalid
	}
	p, err := pow10(power)
	if err != nil {
		return nil, err
	}
	num, err := mul(t.value, p)
	if err != nil {
		return nil, err
	}
	den, err := pow10(t.scale)
	if err != nil {
		return nil, err
	}
	q, r := new(big.Int).QuoRem(num, den, new(big.Int))
	if r.Sign() != 0 {
		return nil, ErrNotWhole
	}
	return q, nil
}

// isUnitFirstCount reports whether, after a leading သိန်း/သန်း/ကုဋေ, the rest
// is a count for it. A count is digits, or words using units up to ထောင်
// (ငါးဆယ်, နှစ်ရာ …). Otherwise (e.g. သိန်းငါးသောင်း, သိန်းခွဲ) the bare unit
// means one of it.
func isUnitFirstCount(rest []token) bool {
	if len(rest) == 0 {
		return false
	}
	for _, t := range rest {
		if !(t.kind == tokCount || (t.kind == tokUnit && t.power <= 3)) {
			return false
		}
	}
	return true
}

// countTimesUnit returns count × 10^power, where count is one number token or
// a spelled-out expression.
func countTimesUnit(count []token, power uint32) (*big.Int, error) {
	if len(count) == 1 && count[0].kind == tokCount {
		return scaleCount(count[0], power)
	}
	v, err := expr(count)
	if err != nil {
		return nil, err
	}
	p, err := pow10(power)
	if err != nil {
		return nil, err
	}
	return mul(v, p)
}

func expr(tokens []token) (*big.Int, error) {
	// Split at the last occurrence of the largest unit.
	at, power := -1, uint32(0)
	for i, t := range tokens {
		if t.kind == tokUnit && (at < 0 || t.power >= power) {
			at, power = i, t.power
		}
	}
	if at < 0 {
		if len(tokens) == 1 && tokens[0].kind == tokCount {
			return scaleCount(tokens[0], 0)
		}
		return nil, ErrInvalid
	}

	unitValue, err := pow10(power)
	if err != nil {
		return nil, err
	}
	left := tokens[:at]
	right := tokens[at+1:]
	isHalf := len(right) > 0 && right[0].kind == tokHalf
	if isHalf {
		right = right[1:]
	}

	var value *big.Int
	switch {
	case len(left) == 0:
		value = unitValue // ထောင့်ငါးရာ: a bare unit means one of it
	case len(left) == 1 && left[0].kind == tokCount:
		// A count before the unit: ၅သိန်း.
		if value, err = countTimesUnit(left, power); err != nil {
			return nil, err
		}
	default:
		// Spelled out, as in ငါးဆယ်သိန်း, တစ်ဆယ့်နှစ်ကုဋေ.
		maxLeftUnit := uint32(0)
		for _, t := range left {
			if t.kind == tokUnit && t.power > maxLeftUnit {
				maxLeftUnit = t.power
			}
		}
		if !(power == 7 || (power >= 5 && maxLeftUnit <= 3)) {
			return nil, ErrInvalid
		}
		if value, err = countTimesUnit(left, power); err != nil {
			return nil, err
		}
	}

	if isHalf {
		if len(right) > 0 {
			return nil, ErrInvalid
		}
		return add(value, new(big.Int).Rsh(unitValue, 1))
	}
	if len(right) > 0 {
		rest, err := expr(right)
		if err != nil {
			return nil, err
		}
		if rest.Cmp(unitValue) >= 0 {
			return nil, ErrInvalid
		}
		return add(value, rest)
	}
	return value, nil
}
