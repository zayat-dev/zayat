package number_test

import (
	"errors"
	"fmt"

	"github.com/zayat-dev/zayat/go/number"
)

func ExampleToMyanmarDigits() {
	fmt.Println(number.ToMyanmarDigits("2026"))
	fmt.Println(number.ToMyanmarDigits("Room 42"))
	// Output:
	// ၂၀၂၆
	// Room ၄၂
}

func ExampleToArabicDigits() {
	fmt.Println(number.ToArabicDigits("၁၂၃"))
	// Output: 123
}

func ExampleToBurmeseWords() {
	fmt.Println(number.ToBurmeseWords(52000))
	fmt.Println(number.ToBurmeseWords(15))
	// Output:
	// ငါးသောင်းနှစ်ထောင်
	// တစ်ဆယ့်ငါး
}

func ExampleParseBurmeseAmount() {
	for _, s := range []string{"၅သိန်း", "၂သောင်းခွဲ", "ငါးသောင်းနှစ်ထောင်", "သိန်း ၁၅၀"} {
		n, err := number.ParseBurmeseAmount(s)
		fmt.Println(n, err)
	}
	// Output:
	// 500000 <nil>
	// 25000 <nil>
	// 52000 <nil>
	// 15000000 <nil>
}

func ExampleParseBurmeseAmount_errors() {
	_, err := number.ParseBurmeseAmount("၁.၅")
	fmt.Println(errors.Is(err, number.ErrNotWhole))
	// Output: true
}
