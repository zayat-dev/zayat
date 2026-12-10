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
