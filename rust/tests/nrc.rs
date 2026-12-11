//! Checks the generated township table against data/nrc/townships.json.

use serde_json::Value;
use std::path::Path;
use zayat::nrc::{self, Lang, Nrc, Options, Status, TownshipStatus};

fn data() -> Value {
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../data/nrc/townships.json");
    let text = std::fs::read_to_string(&path)
        .unwrap_or_else(|e| panic!("cannot read {}: {e}", path.display()));
    serde_json::from_str(&text).unwrap()
}

#[test]
fn table_matches_data() {
    let data = data();
    assert_eq!(nrc::RETRIEVED, data["retrieved"], "run `pnpm gen`");
    let mut table = Vec::new();
    for state in 1..=14 {
        for t in nrc::townships(state, true).unwrap() {
            table.push((
                state as u64,
                t.mm.to_string(),
                t.en.to_string(),
                t.status.as_str(),
            ));
        }
    }
    let want: Vec<_> = data["townships"]
        .as_array()
        .unwrap()
        .iter()
        .map(|t| {
            (
                t["state"].as_u64().unwrap(),
                t["mm"].as_str().unwrap().to_string(),
                t["en"].as_str().unwrap().to_string(),
                t["status"].as_str().unwrap(),
            )
        })
        .collect();
    assert_eq!(table, want, "generated table is stale: run `pnpm gen`");
    for state in 1..=14 {
        assert!(nrc::townships(state, false)
            .unwrap()
            .iter()
            .all(|t| t.status == TownshipStatus::Confirmed));
    }
}

#[test]
fn every_township_round_trips_and_dropped_codes_are_invalid() {
    let data = data();
    for t in data["townships"].as_array().unwrap() {
        let n = Nrc {
            state: t["state"].as_u64().unwrap() as u8,
            township: t["mm"].as_str().unwrap().into(),
            citizenship: "နိုင်".into(),
            number: "123456".into(),
        };
        let text = nrc::format(&n, Lang::Mm).unwrap();
        assert_eq!(nrc::parse(&text).unwrap(), n);
        let want = if t["status"] == "confirmed" {
            Status::Valid
        } else {
            Status::ValidWithWarning
        };
        assert_eq!(nrc::validate(&text, Options::default()).status, want);
    }
    for t in data["dropped"].as_array().unwrap() {
        let text = format!("{}/{}(N)123456", t["state"], t["mm"].as_str().unwrap());
        assert_eq!(
            nrc::validate(&text, Options::default()).reason,
            Some(nrc::Error::UnknownTownship)
        );
    }
}
