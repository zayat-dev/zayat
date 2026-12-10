package number

// Shared Burmese number vocabulary. Keep in sync with
// js/packages/core/src/number/vocab.ts and rust/src/number/vocab.rs.

// digitWords are the digit words 0–9. 7 is spelled ခုနစ်.
var digitWords = [10]string{
	"သုည",
	"တစ်",
	"နှစ်",
	"သုံး",
	"လေး",
	"ငါး",
	"ခြောက်",
	"ခုနစ်",
	"ရှစ်",
	"ကိုး",
}

// digitWordVariant is another digit spelling accepted when parsing.
type digitWordVariant struct {
	word  string
	value int64
}

var digitWordVariants = [...]digitWordVariant{{"ခုနှစ်", 7}}

type unit struct {
	// power of ten.
	power uint32
	// plain is the form used when no other digit follows, e.g. ဆယ်.
	plain string
	// combining is the form used when another digit follows, e.g. ဆယ့်.
	// Same as plain if there is none.
	combining string
}

// units are 10^1 … 10^7, smallest first.
// Combining forms add dot below (U+1037), placed before asat (U+103A) in canonical order.
var units = [7]unit{
	{1, "ဆယ်", "ဆယ့်"},     // ဆယ် / ဆယ့်
	{2, "ရာ", "ရာ့"},       // ရာ / ရာ့
	{3, "ထောင်", "ထောင့်"}, // ထောင် / ထောင့်
	{4, "သောင်း", "သောင်း"},
	{5, "သိန်း", "သိန်း"},
	{6, "သန်း", "သန်း"},
	{7, "ကုဋေ", "ကုဋေ"},
}

// half is ခွဲ: "and a half" of the unit before it, e.g. ၂သောင်းခွဲ = 25,000.
const half = "ခွဲ"
