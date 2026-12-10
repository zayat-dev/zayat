package number

import (
	"errors"
	"math"
	"strings"
	"testing"
)

func TestDigitsRoundTrip(t *testing.T) {
	if got := ToArabicDigits(ToMyanmarDigits("Room 42")); got != "Room 42" {
		t.Errorf("got %q", got)
	}
}

func TestDigitsKeepInvalidUTF8(t *testing.T) {
	in := "1\xff\xe1\x81" // invalid byte, then a truncated Myanmar digit
	if got := ToMyanmarDigits(in); got != "၁\xff\xe1\x81" {
		t.Errorf("ToMyanmarDigits(%q) = %q", in, got)
	}
	if got := ToArabicDigits("၁\xff\xe1\x81"); got != in {
		t.Errorf("ToArabicDigits = %q", got)
	}
}

func TestWordsLargestUint64(t *testing.T) {
	if ToBurmeseWords(math.MaxUint64) == "" {
		t.Error("empty")
	}
}

func TestWordsCanonicalMarkOrder(t *testing.T) {
	for n := uint64(0); n <= 20_000; n++ {
		if w := ToBurmeseWords(n); strings.Contains(w, "့်") {
			t.Fatalf("%d: %q has asat before dot below", n, w)
		}
	}
}

func TestParseRoundTripsWords(t *testing.T) {
	check := func(n uint64) {
		t.Helper()
		got, err := ParseBurmeseAmount(ToBurmeseWords(n))
		if err != nil || got != n {
			t.Fatalf("n = %d: got %d, %v", n, got, err)
		}
	}
	for n := uint64(0); n <= 200_000; n++ {
		check(n)
	}
	for i := uint64(0); i < 2_000; i++ {
		check(i * 7_919_993_771)
	}
	check(math.MaxUint64)
}

func TestParseErrors(t *testing.T) {
	cases := []struct {
		in   string
		want error
	}{
		{"  ", ErrEmpty},
		{"၁.၅", ErrNotWhole},
		{"1,23", ErrMalformedNumber},
		{"၅.", ErrMalformedNumber},
		{"၅abc", ErrUnexpectedText},
		{"၅သောင်း၂သိန်း", ErrInvalid},
		{"၂၀၀၀၀၀ကုဋေကုဋေ", ErrTooLarge},
		{"18446744073709551616", ErrTooLarge},
	}
	for _, c := range cases {
		if _, err := ParseBurmeseAmount(c.in); !errors.Is(err, c.want) {
			t.Errorf("ParseBurmeseAmount(%q) error = %v, want %v", c.in, err, c.want)
		}
	}
	if _, err := ParseBurmeseAmount("၅abc"); err == nil || !strings.HasSuffix(err.Error(), "at byte 3") {
		t.Errorf("want byte offset 3, got %v", err)
	}
}
