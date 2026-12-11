package nrc

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"testing"
)

// vector is one entry of the shared, language-independent spec at the repo root.
type vector struct {
	Fn         string          `json:"fn"`
	Input      json.RawMessage `json:"input"`
	Options    map[string]any  `json:"options"`
	Expected   json.RawMessage `json:"expected"`
	Error      Code            `json:"error"`
	Candidates []string        `json:"candidates"`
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

func nrcJSON(n *Nrc) any {
	if n == nil {
		return nil
	}
	return map[string]any{"state": n.State, "township": n.Township, "citizenship": n.Citizenship, "number": n.Number}
}

// run runs one vector and returns its result, ready to marshal, or the error.
func run(t *testing.T, v vector) (any, error) {
	t.Helper()
	decode := func(out any) {
		if err := json.Unmarshal(v.Input, out); err != nil {
			t.Fatalf("bad input %s: %v", v.Input, err)
		}
	}
	flag := func(k string) bool { b, _ := v.Options[k].(bool); return b }
	switch v.Fn {
	case "parseNrc":
		var s string
		decode(&s)
		n, err := Parse(s)
		if err != nil {
			return nil, err
		}
		return nrcJSON(&n), nil
	case "validateNrc":
		var s string
		decode(&s)
		r := Validate(s, Options{Strict: flag("strict")})
		out := map[string]any{"status": r.Status, "reason": nil, "nrc": nrcJSON(r.Nrc)}
		if r.Reason != "" {
			out["reason"] = r.Reason
		}
		if r.Reason == AmbiguousTownship {
			out["candidates"] = r.Candidates
		}
		return out, nil
	case "formatNrc":
		var n Nrc
		decode(&n)
		lang, _ := v.Options["lang"].(string)
		return Format(n, Lang(lang))
	case "getNrcStates":
		var out []any
		for _, s := range States() {
			out = append(out, map[string]any{"state": s.State, "en": s.En, "mm": s.Mm})
		}
		return out, nil
	case "getNrcTownships":
		var state int
		decode(&state)
		ts, err := Townships(state, flag("includeDisputed"))
		if err != nil {
			return nil, err
		}
		out := []any{}
		for _, tw := range ts {
			out = append(out, map[string]any{"mm": tw.Mm, "en": tw.En, "status": tw.Status})
		}
		return out, nil
	case "getNrcCitizenships":
		var out []any
		for _, c := range Citizenships() {
			out = append(out, map[string]any{"mm": c.Mm, "en": c.En})
		}
		return out, nil
	}
	t.Fatalf("unknown fn %q in spec", v.Fn)
	return nil, nil
}

// sameJSON compares a result with expected JSON after a round trip through JSON.
func sameJSON(t *testing.T, actual any, expected json.RawMessage) bool {
	t.Helper()
	raw, err := json.Marshal(actual)
	if err != nil {
		t.Fatal(err)
	}
	decode := func(raw []byte) string {
		d := json.NewDecoder(bytes.NewReader(raw))
		d.UseNumber()
		var v any
		if err := d.Decode(&v); err != nil {
			return fmt.Sprintf("invalid JSON %q", raw)
		}
		return fmt.Sprintf("%#v", v)
	}
	return decode(raw) == decode(expected)
}

func TestSpecNrc(t *testing.T) {
	for _, v := range loadSpec(t, "nrc.json") {
		name := fmt.Sprintf("%s(%s)", v.Fn, v.Input)
		if v.Options != nil {
			name += fmt.Sprintf("%v", v.Options)
		}
		t.Run(name, func(t *testing.T) {
			actual, err := run(t, v)
			wantErr := string(v.Expected) == "null"
			var e *Error
			switch {
			case wantErr && err == nil:
				t.Errorf("expected error %s, got %v", v.Error, actual)
			case !wantErr && err != nil:
				t.Errorf("expected %s, got error %v", v.Expected, err)
			case wantErr && !errors.As(err, &e):
				t.Errorf("expected *Error %s, got %v", v.Error, err)
			case wantErr && (e.Code != v.Error || fmt.Sprint(e.Candidates) != fmt.Sprint(v.Candidates)):
				t.Errorf("expected %s %v, got %s %v", v.Error, v.Candidates, e.Code, e.Candidates)
			case !wantErr && !sameJSON(t, actual, v.Expected):
				t.Errorf("expected %s, got %v", v.Expected, actual)
			}
		})
	}
}
