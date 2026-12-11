package nrc

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/zayat-dev/zayat/go/number"
)

//go:generate node ../../scripts/nrc-codegen.mjs go

// Nrc is a parsed NRC. Codes are kept in Burmese, the form printed on the card.
type Nrc struct {
	State       int    `json:"state"`       // 1–14
	Township    string `json:"township"`    // Burmese township code, e.g. "ဥကတ"
	Citizenship string `json:"citizenship"` // Burmese citizenship type, e.g. "နိုင်"
	Number      string `json:"number"`      // six ASCII digits, leading zeros kept
}

// Lang is the output language of Format.
type Lang string

// Output languages.
const (
	En Lang = "en"
	Mm Lang = "mm"
)

// Code says why an NRC was rejected (or, for DisputedTownship, flagged).
type Code string

// Error codes, identical in every implementation.
const (
	InvalidFormat      Code = "INVALID_FORMAT"      // not shaped like state/township(type)number
	UnknownState       Code = "UNKNOWN_STATE"       // state is not 1–14
	UnknownTownship    Code = "UNKNOWN_TOWNSHIP"    // township code not known for this state (dropped codes included)
	AmbiguousTownship  Code = "AMBIGUOUS_TOWNSHIP"  // an English township code fits several Burmese codes
	DisputedTownship   Code = "DISPUTED_TOWNSHIP"   // the township code is disputed (only from Validate)
	UnknownCitizenship Code = "UNKNOWN_CITIZENSHIP" // not one of Citizenships()
	InvalidNumber      Code = "INVALID_NUMBER"      // the number is not exactly 6 digits
)

var messages = map[Code]string{
	InvalidFormat:      "not an NRC: expected state/township(type)number",
	UnknownState:       "unknown NRC state: expected 1-14",
	UnknownTownship:    "unknown NRC township code for this state",
	AmbiguousTownship:  "English NRC township code fits several Burmese codes",
	DisputedTownship:   "NRC township code is disputed",
	UnknownCitizenship: "unknown NRC citizenship type",
	InvalidNumber:      "NRC number must be 6 digits",
}

// Error is the error returned by Parse, Format and Townships. Use errors.As
// to read its Code.
type Error struct {
	Code Code
	// Candidates holds, for AmbiguousTownship, the Burmese codes the English
	// code fits. Otherwise it is empty.
	Candidates []string
}

func (e *Error) Error() string {
	msg := "nrc: " + messages[e.Code]
	if len(e.Candidates) > 0 {
		msg += ": " + strings.Join(e.Candidates, ", ")
	}
	return msg
}

func fail(code Code) *Error { return &Error{Code: code} }

// Status is the outcome of Validate.
type Status string

// Validation outcomes.
const (
	Valid            Status = "valid"
	ValidWithWarning Status = "valid_with_warning" // the township code is disputed
	Invalid          Status = "invalid"
)

// Result is the result of Validate.
type Result struct {
	Status Status
	// Reason is "" when valid, DisputedTownship for a warning, and otherwise
	// why the NRC is invalid.
	Reason Code
	// Candidates holds, for AmbiguousTownship, the Burmese codes the English
	// code fits.
	Candidates []string
	// Nrc is the parsed NRC, or nil when invalid.
	Nrc *Nrc
}

// Options configures Validate.
type Options struct {
	// Strict rejects disputed township codes instead of warning.
	Strict bool
}

// State is an NRC state number for a form dropdown.
type State struct {
	State int
	En    string // the number in Arabic digits, e.g. "12"
	Mm    string // the number in Myanmar digits, e.g. "၁၂"
}

// TownshipStatus says whether a township code is confirmed by independent sources.
type TownshipStatus string

// Township statuses.
const (
	Confirmed TownshipStatus = "confirmed"
	Disputed  TownshipStatus = "disputed"
)

// Township is a township code for a form dropdown.
type Township struct {
	Mm     string // Burmese code, e.g. "ဥကတ"
	En     string // canonical English code, e.g. "OuKaTa"
	Status TownshipStatus
}

// Citizenship is a citizenship type.
type Citizenship struct {
	Mm string // Burmese form, e.g. "နိုင်"
	En string // English letter, e.g. "N"
}

var citizenships = []Citizenship{
	{Mm: "နိုင်", En: "N"},
	{Mm: "ဧည့်", En: "E"},
	{Mm: "ပြု", En: "P"},
}

const states = 14

func stateRows(state int) ([]row, error) {
	if state < 1 || state > states {
		return nil, fail(UnknownState)
	}
	var out []row
	for _, r := range rows {
		if r.state == state {
			out = append(out, r)
		}
	}
	return out, nil
}

// isIgnorable reports whitespace (Unicode White_Space) and zero-width
// characters, which input may contain anywhere.
func isIgnorable(c rune) bool {
	switch {
	case c >= 0x09 && c <= 0x0d, c == 0x20, c == 0x85, c == 0xa0, c == 0x1680,
		c >= 0x2000 && c <= 0x200d, c == 0x2028, c == 0x2029, c == 0x202f,
		c == 0x205f, c == 0x2060, c == 0x3000, c == 0xfeff:
		return true
	}
	return false
}

// normalize drops ignorable characters; full-width ( ) / become ASCII.
func normalize(text string) []rune {
	out := make([]rune, 0, len(text))
	for _, c := range text {
		switch {
		case isIgnorable(c):
		case c == '（':
			out = append(out, '(')
		case c == '）':
			out = append(out, ')')
		case c == '／':
			out = append(out, '/')
		default:
			out = append(out, c)
		}
	}
	return out
}

// readDigits converts Arabic or Myanmar digits (mixed) to ASCII digits, or
// reports false if anything else is present.
func readDigits(s []rune) (string, bool) {
	var b strings.Builder
	for _, c := range s {
		switch {
		case c >= '0' && c <= '9':
			b.WriteRune(c)
		case c >= 0x1040 && c <= 0x1049:
			b.WriteRune('0' + (c - 0x1040))
		default:
			return "", false
		}
	}
	return b.String(), true
}

// only returns the index of c if it occurs exactly once, or -1.
func only(s []rune, c rune) int {
	at := -1
	for i, x := range s {
		if x == c {
			if at >= 0 {
				return -1
			}
			at = i
		}
	}
	return at
}

// isBurmeseLetter reports letters U+1000–U+102A, and MYANMAR DIGIT ZERO, a
// common typo for the letter WA.
func isBurmeseLetter(c rune) bool {
	return (c >= 0x1000 && c <= 0x102a) || c == 0x1040
}

func isASCIILetters(s []rune) bool {
	for _, c := range s {
		if !(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z') {
			return false
		}
	}
	return len(s) > 0
}

func spellingsOf(c rune) []string {
	for _, l := range letters {
		if l.char == c {
			return l.spellings
		}
	}
	return nil
}

// spells reports whether the English code en can be read as the Burmese code
// mm, one syllable per letter.
func spells(en string, mm []rune) bool {
	if len(mm) == 0 {
		return en == ""
	}
	for _, s := range spellingsOf(mm[0]) {
		if len(en) >= len(s) && strings.EqualFold(en[:len(s)], s) && spells(en[len(s):], mm[1:]) {
			return true
		}
	}
	return false
}

func findTownship(state int, code []rune) (row, error) {
	rs, err := stateRows(state)
	if err != nil {
		return row{}, err
	}
	burmese := len(code) > 0
	for _, c := range code {
		burmese = burmese && isBurmeseLetter(c)
	}
	switch {
	case burmese:
		mm := strings.ReplaceAll(string(code), "၀", "ဝ")
		for _, r := range rs {
			if r.mm == mm {
				return r, nil
			}
		}
		return row{}, fail(UnknownTownship)
	case isASCIILetters(code):
		var matches []row
		for _, r := range rs {
			if spells(string(code), []rune(r.mm)) {
				matches = append(matches, r)
			}
		}
		switch len(matches) {
		case 0:
			return row{}, fail(UnknownTownship)
		case 1:
			return matches[0], nil
		}
		candidates := make([]string, len(matches))
		for i, r := range matches {
			candidates[i] = r.mm
		}
		return row{}, &Error{Code: AmbiguousTownship, Candidates: candidates}
	}
	return row{}, fail(InvalidFormat)
}

func findCitizenship(s []rune) (Citizenship, error) {
	text := string(s)
	// Marks in canonical order: dot below before asat, i before u.
	mm := strings.ReplaceAll(text, "့်", "့်")
	mm = strings.ReplaceAll(mm, "ုိ", "ို")
	ascii := isASCIILetters(s)
	for _, c := range citizenships {
		if c.Mm == mm || (ascii && strings.EqualFold(c.En, text)) {
			return c, nil
		}
	}
	return Citizenship{}, fail(UnknownCitizenship)
}

// read returns the NRC and whether its township code is disputed.
func read(text string) (Nrc, bool, error) {
	s := normalize(text)
	slash, open, end := only(s, '/'), only(s, '('), only(s, ')')
	if slash < 0 || open < 0 || end < 0 || !(slash < open && open < end) {
		return Nrc{}, false, fail(InvalidFormat)
	}
	digits, ok := readDigits(s[:slash])
	if !ok || len(digits) < 1 || len(digits) > 2 {
		return Nrc{}, false, fail(InvalidFormat)
	}
	state, _ := strconv.Atoi(digits)
	code := s[slash+1 : open]
	if len(code) == 0 {
		return Nrc{}, false, fail(InvalidFormat)
	}
	township, err := findTownship(state, code)
	if err != nil {
		return Nrc{}, false, err
	}
	citizenship, err := findCitizenship(s[open+1 : end])
	if err != nil {
		return Nrc{}, false, err
	}
	num, ok := readDigits(s[end+1:])
	if !ok || len(num) != 6 {
		return Nrc{}, false, fail(InvalidNumber)
	}
	return Nrc{State: state, Township: township.mm, Citizenship: citizenship.Mm, Number: num}, township.disputed, nil
}

// Parse parses an NRC written in Burmese or English.
//
// It accepts Myanmar, Arabic or mixed digits, whitespace and zero-width
// characters anywhere, full-width ( ) /, any case and any accepted
// romanization of the township code (UKaTa, OuKaTa), and ၀ typed for ဝ in a
// Burmese township code. Disputed township codes are accepted; dropped ones
// are not.
//
// An English township code that fits several Burmese codes (13/MaYaNa = မယန
// or မရန) returns an *Error with Code AmbiguousTownship and the Candidates;
// it is never guessed.
func Parse(text string) (Nrc, error) {
	n, _, err := read(text)
	return n, err
}

// Validate checks an NRC without failing.
//
// By default a disputed township code gives ValidWithWarning (reason
// DisputedTownship); with Strict it is Invalid. Validity means the format and
// codes are known: it says nothing about whether a card was issued.
func Validate(text string, opts Options) Result {
	n, disputed, err := read(text)
	switch {
	case err != nil:
		e := err.(*Error)
		return Result{Status: Invalid, Reason: e.Code, Candidates: e.Candidates}
	case !disputed:
		return Result{Status: Valid, Nrc: &n}
	case opts.Strict:
		return Result{Status: Invalid, Reason: DisputedTownship}
	}
	return Result{Status: ValidWithWarning, Reason: DisputedTownship, Nrc: &n}
}

// Format writes an NRC in canonical Burmese or English form. It fails if a
// field is not valid: Township and Citizenship must be Burmese, Number six
// ASCII digits.
func Format(n Nrc, lang Lang) (string, error) {
	if lang != En && lang != Mm {
		return "", fmt.Errorf("nrc: unknown language %q", lang)
	}
	rs, err := stateRows(n.State)
	if err != nil {
		return "", err
	}
	var township *row
	for i := range rs {
		if rs[i].mm == n.Township {
			township = &rs[i]
		}
	}
	if township == nil {
		return "", fail(UnknownTownship)
	}
	var citizenship *Citizenship
	for i := range citizenships {
		if citizenships[i].Mm == n.Citizenship {
			citizenship = &citizenships[i]
		}
	}
	if citizenship == nil {
		return "", fail(UnknownCitizenship)
	}
	if len(n.Number) != 6 || strings.Trim(n.Number, "0123456789") != "" {
		return "", fail(InvalidNumber)
	}
	state := strconv.Itoa(n.State)
	if lang == En {
		return state + "/" + township.en + "(" + citizenship.En + ")" + n.Number, nil
	}
	return number.ToMyanmarDigits(state) + "/" + township.mm + "(" + citizenship.Mm + ")" + number.ToMyanmarDigits(n.Number), nil
}

// States returns the NRC state numbers 1–14 for a form dropdown.
func States() []State {
	out := make([]State, states)
	for i := range out {
		s := strconv.Itoa(i + 1)
		out[i] = State{State: i + 1, En: s, Mm: number.ToMyanmarDigits(s)}
	}
	return out
}

// Townships returns the township codes of a state for a form dropdown, in
// Burmese alphabetical order: confirmed codes only, unless includeDisputed.
// It fails with UnknownState if state is not 1–14.
func Townships(state int, includeDisputed bool) ([]Township, error) {
	rs, err := stateRows(state)
	if err != nil {
		return nil, err
	}
	out := []Township{}
	for _, r := range rs {
		switch {
		case !r.disputed:
			out = append(out, Township{Mm: r.mm, En: r.en, Status: Confirmed})
		case includeDisputed:
			out = append(out, Township{Mm: r.mm, En: r.en, Status: Disputed})
		}
	}
	return out, nil
}

// Citizenships returns the supported citizenship types: နိုင် (N), ဧည့် (E),
// ပြု (P).
func Citizenships() []Citizenship {
	return append([]Citizenship(nil), citizenships...)
}
