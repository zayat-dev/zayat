package number

import "strings"

const kude = 10_000_000 // ကုဋေ, 10^7

// ToBurmeseWords spells n in Burmese words.
//
// Units: ဆယ် ရာ ထောင် သောင်း သိန်း သန်း ကုဋေ. A unit takes its combining form
// (ဆယ့် ရာ့ ထောင့်) when another non-zero digit follows it. Above ကုဋေ, the
// count of ကုဋေ is itself spelled out: 10^8 → တစ်ဆယ်ကုဋေ.
func ToBurmeseWords(n uint64) string {
	if n == 0 {
		return digitWords[0]
	}
	var b strings.Builder
	spell(n, &b)
	return b.String()
}

func spell(n uint64, b *strings.Builder) {
	if n >= kude {
		spell(n/kude, b)
		b.WriteString(units[6].plain)
		if rest := n % kude; rest > 0 {
			belowKude(rest, b)
		}
		return
	}
	belowKude(n, b)
}

// belowKude spells 1 ≤ n < 10^7.
func belowKude(n uint64, b *strings.Builder) {
	scale := uint64(1_000_000)
	for power := 6; power >= 0; power-- {
		digit := n / scale % 10
		if digit != 0 {
			b.WriteString(digitWords[digit])
			if power > 0 {
				u := units[power-1]
				if n%scale == 0 {
					b.WriteString(u.plain)
				} else {
					b.WriteString(u.combining)
				}
			}
		}
		scale /= 10
	}
}
