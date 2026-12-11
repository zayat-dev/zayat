package nrc_test

import (
	"errors"
	"fmt"

	"github.com/zayat-dev/zayat/go/nrc"
)

func ExampleParse() {
	n, err := nrc.Parse("12/OuKaTa(N)123456")
	if err != nil {
		panic(err)
	}
	fmt.Println(n.State, n.Township, n.Citizenship, n.Number)
	mm, _ := nrc.Format(n, nrc.Mm)
	fmt.Println(mm)
	// Output:
	// 12 ဥကတ နိုင် 123456
	// ၁၂/ဥကတ(နိုင်)၁၂၃၄၅၆
}

func ExampleParse_ambiguous() {
	_, err := nrc.Parse("13/MaYaNa(N)123456")
	var e *nrc.Error
	if errors.As(err, &e) {
		fmt.Println(e.Code, e.Candidates)
	}
	// Output: AMBIGUOUS_TOWNSHIP [မယန မရန]
}

func ExampleValidate() {
	r := nrc.Validate("13/MaNaTa(N)123456", nrc.Options{})
	fmt.Println(r.Status, r.Reason)
	r = nrc.Validate("13/MaNaTa(N)123456", nrc.Options{Strict: true})
	fmt.Println(r.Status, r.Reason)
	// Output:
	// valid_with_warning DISPUTED_TOWNSHIP
	// invalid DISPUTED_TOWNSHIP
}
