//! Runs the shared, language-independent vectors in `spec/` at the repo root.

use serde_json::Value;
use std::path::Path;

fn load(name: &str) -> Vec<Value> {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../spec")
        .join(name);
    let text = std::fs::read_to_string(&path)
        .unwrap_or_else(|e| panic!("cannot read {}: {e}", path.display()));
    serde_json::from_str(&text).expect("spec file must be a JSON array")
}

/// Runs one vector. Returns `Some(actual)` for a success and `None` for an error.
fn run(fn_name: &str, input: &Value) -> Option<Value> {
    let s = || input.as_str().expect("input must be a string");
    match fn_name {
        "toMyanmarDigits" => Some(zayat::to_myanmar_digits(s()).into()),
        "toArabicDigits" => Some(zayat::to_arabic_digits(s()).into()),
        "toBurmeseWords" => {
            Some(zayat::to_burmese_words(input.as_u64().expect("input must be a u64")).into())
        }
        "parseBurmeseAmount" => zayat::parse_burmese_amount(s()).ok().map(Value::from),
        other => panic!("unknown fn {other:?} in spec"),
    }
}

#[test]
fn number_vectors() {
    let vectors = load("number.json");
    assert!(!vectors.is_empty());
    let mut failures = Vec::new();
    for v in &vectors {
        let fn_name = v["fn"].as_str().expect("fn must be a string");
        let input = &v["input"];
        let expected = &v["expected"];
        let actual = run(fn_name, input);
        let ok = match (&actual, expected) {
            (None, Value::Null) => true,
            (Some(a), e) => a == e,
            (None, _) => false,
        };
        if !ok {
            failures.push(format!(
                "{fn_name}({input}): expected {expected}, got {actual:?}"
            ));
        }
    }
    assert!(
        failures.is_empty(),
        "{} failing vectors:\n{}",
        failures.len(),
        failures.join("\n")
    );
}

mod nrc_spec {
    use super::load;
    use serde_json::{json, Value};
    use zayat::nrc::{self, Lang, Nrc, Options};

    fn nrc_json(n: &Nrc) -> Value {
        json!({ "state": n.state, "township": n.township, "citizenship": n.citizenship, "number": n.number })
    }

    fn state(v: &Value) -> u8 {
        u8::try_from(v.as_u64().expect("state must be a number")).expect("state must fit u8")
    }

    /// Runs one vector: `Ok(result)` or `Err((code, candidates))`.
    fn run(fn_name: &str, input: &Value, options: &Value) -> Result<Value, (String, Vec<String>)> {
        let err = |e: nrc::Error| (e.code().to_string(), e.candidates().to_vec());
        let s = || input.as_str().expect("input must be a string");
        let flag = |k: &str| options[k].as_bool().unwrap_or(false);
        match fn_name {
            "parseNrc" => nrc::parse(s()).map(|n| nrc_json(&n)).map_err(err),
            "validateNrc" => {
                let v = nrc::validate(
                    s(),
                    Options {
                        strict: flag("strict"),
                    },
                );
                let mut out = json!({
                    "status": v.status.as_str(),
                    "reason": v.reason.as_ref().map(nrc::Error::code),
                    "nrc": v.nrc.as_ref().map(nrc_json),
                });
                if let Some(e @ nrc::Error::AmbiguousTownship { .. }) = &v.reason {
                    out["candidates"] = json!(e.candidates());
                }
                Ok(out)
            }
            "formatNrc" => {
                let n = Nrc {
                    state: state(&input["state"]),
                    township: input["township"].as_str().unwrap().into(),
                    citizenship: input["citizenship"].as_str().unwrap().into(),
                    number: input["number"].as_str().unwrap().into(),
                };
                let lang = match options["lang"].as_str() {
                    Some("en") => Lang::En,
                    Some("mm") => Lang::Mm,
                    other => panic!("bad lang {other:?}"),
                };
                nrc::format(&n, lang).map(Value::from).map_err(err)
            }
            "getNrcStates" => Ok(nrc::states()
                .iter()
                .map(|s| json!({ "state": s.state, "en": s.en, "mm": s.mm }))
                .collect()),
            "getNrcTownships" => nrc::townships(state(input), flag("includeDisputed"))
                .map(|ts| {
                    ts.iter()
                        .map(|t| json!({ "mm": t.mm, "en": t.en, "status": t.status.as_str() }))
                        .collect()
                })
                .map_err(err),
            "getNrcCitizenships" => Ok(nrc::citizenships()
                .iter()
                .map(|c| json!({ "mm": c.mm, "en": c.en }))
                .collect()),
            other => panic!("unknown fn {other:?} in spec"),
        }
    }

    #[test]
    fn nrc_vectors() {
        let vectors = load("nrc.json");
        assert!(!vectors.is_empty());
        let mut failures = Vec::new();
        for v in &vectors {
            let fn_name = v["fn"].as_str().expect("fn must be a string");
            let actual = run(fn_name, &v["input"], &v["options"]);
            let ok = match (&actual, &v["expected"]) {
                (Ok(a), e) => a == e,
                (Err((code, candidates)), Value::Null) => {
                    let want: Vec<String> = v["candidates"]
                        .as_array()
                        .map(|a| a.iter().map(|c| c.as_str().unwrap().to_string()).collect())
                        .unwrap_or_default();
                    v["error"] == code.as_str() && *candidates == want
                }
                (Err(_), _) => false,
            };
            if !ok {
                failures.push(format!(
                    "{fn_name}({}, {}): expected {} {}, got {actual:?}",
                    v["input"], v["options"], v["expected"], v["error"]
                ));
            }
        }
        assert!(
            failures.is_empty(),
            "{} failing vectors:\n{}",
            failures.len(),
            failures.join("\n")
        );
    }
}
