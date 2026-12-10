package number

import (
	"bytes"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"testing"
)

// vector is one entry of the shared, language-independent spec at the repo root.
type vector struct {
	Fn       string          `json:"fn"`
	Input    json.RawMessage `json:"input"`
	Expected json.RawMessage `json:"expected"`
}

func loadSpec(t *testing.T, name string) []vector {
	t.Helper()
	path := filepath.Join("..", "..", "spec", name)
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("cannot read %s: %v", path, err)
	}
	var vs []vector
	if err := json.Unmarshal(data, &vs); err != nil {
		t.Fatalf("%s must be a JSON array of vectors: %v", path, err)
	}
	if len(vs) == 0 {
		t.Fatalf("%s has no vectors", path)
	}
	return vs
}

// run runs one vector and returns its result as JSON, or the error.
func run(t *testing.T, fn string, input json.RawMessage) (json.RawMessage, error) {
	t.Helper()
	str := func() string {
		var s string
		if err := json.Unmarshal(input, &s); err != nil {
			t.Fatalf("input must be a string: %s", input)
		}
		return s
	}
	marshal := func(v any) json.RawMessage {
		out, err := json.Marshal(v)
		if err != nil {
			t.Fatal(err)
		}
		return out
	}
	switch fn {
	case "toMyanmarDigits":
		return marshal(ToMyanmarDigits(str())), nil
	case "toArabicDigits":
		return marshal(ToArabicDigits(str())), nil
	case "toBurmeseWords":
		n, err := strconv.ParseUint(string(input), 10, 64)
		if err != nil {
			t.Fatalf("input must be a uint64: %s", input)
		}
		return marshal(ToBurmeseWords(n)), nil
	case "parseBurmeseAmount":
		n, err := ParseBurmeseAmount(str())
		if err != nil {
			return nil, err
		}
		return json.RawMessage(strconv.FormatUint(n, 10)), nil
	}
	t.Fatalf("unknown fn %q in spec", fn)
	return nil, nil
}

// sameJSON compares two JSON values after decoding, with numbers kept exact.
func sameJSON(a, b json.RawMessage) bool {
	decode := func(raw json.RawMessage) any {
		d := json.NewDecoder(bytes.NewReader(raw))
		d.UseNumber()
		var v any
		if err := d.Decode(&v); err != nil {
			return fmt.Sprintf("invalid JSON %q", raw)
		}
		return v
	}
	return fmt.Sprintf("%#v", decode(a)) == fmt.Sprintf("%#v", decode(b))
}

func TestSpecNumber(t *testing.T) {
	for _, v := range loadSpec(t, "number.json") {
		t.Run(fmt.Sprintf("%s(%s)", v.Fn, v.Input), func(t *testing.T) {
			actual, err := run(t, v.Fn, v.Input)
			wantErr := string(v.Expected) == "null"
			switch {
			case wantErr && err == nil:
				t.Errorf("expected an error, got %s", actual)
			case !wantErr && err != nil:
				t.Errorf("expected %s, got error %v", v.Expected, err)
			case !wantErr && !sameJSON(actual, v.Expected):
				t.Errorf("expected %s, got %s", v.Expected, actual)
			}
		})
	}
}
