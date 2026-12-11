package nrc

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"testing"
)

type dataFile struct {
	Retrieved string `json:"retrieved"`
	Townships []struct {
		State  int    `json:"state"`
		Mm     string `json:"mm"`
		En     string `json:"en"`
		Status string `json:"status"`
	} `json:"townships"`
	Dropped []struct {
		State int    `json:"state"`
		Mm    string `json:"mm"`
	} `json:"dropped"`
}

func loadData(t *testing.T) dataFile {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join("..", "..", "data", "nrc", "townships.json"))
	if err != nil {
		t.Fatal(err)
	}
	var d dataFile
	if err := json.Unmarshal(raw, &d); err != nil {
		t.Fatal(err)
	}
	return d
}

func TestTableMatchesData(t *testing.T) {
	d := loadData(t)
	if Retrieved != d.Retrieved {
		t.Fatalf("generated table is stale (retrieved %s, data %s): run go generate", Retrieved, d.Retrieved)
	}
	var got, want []string
	for s := 1; s <= states; s++ {
		ts, err := Townships(s, true)
		if err != nil {
			t.Fatal(err)
		}
		for _, tw := range ts {
			got = append(got, fmt.Sprint(s, tw.Mm, tw.En, tw.Status))
		}
		confirmed, _ := Townships(s, false)
		for _, tw := range confirmed {
			if tw.Status != Confirmed {
				t.Errorf("%d/%s: disputed code listed without includeDisputed", s, tw.Mm)
			}
		}
	}
	for _, tw := range d.Townships {
		want = append(want, fmt.Sprint(tw.State, tw.Mm, tw.En, tw.Status))
	}
	if fmt.Sprint(got) != fmt.Sprint(want) {
		t.Fatal("generated table differs from data/nrc/townships.json: run go generate")
	}
}

func TestEveryTownship(t *testing.T) {
	d := loadData(t)
	for _, tw := range d.Townships {
		n := Nrc{State: tw.State, Township: tw.Mm, Citizenship: "နိုင်", Number: "123456"}
		text, err := Format(n, Mm)
		if err != nil {
			t.Fatalf("%v: %v", n, err)
		}
		if got, err := Parse(text); err != nil || got != n {
			t.Errorf("%s: got %v, %v", text, got, err)
		}
		want := Valid
		if tw.Status != "confirmed" {
			want = ValidWithWarning
		}
		if r := Validate(text, Options{}); r.Status != want {
			t.Errorf("%s: status %s, want %s", text, r.Status, want)
		}
	}
	for _, tw := range d.Dropped {
		text := fmt.Sprintf("%d/%s(N)123456", tw.State, tw.Mm)
		if r := Validate(text, Options{}); r.Reason != UnknownTownship {
			t.Errorf("dropped %s: reason %q", text, r.Reason)
		}
	}
}
