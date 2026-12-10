# Shared spec

Language-independent test vectors. Every implementation (TypeScript, Rust and Go) loads these files in its test suite and must produce exactly `expected` for each `input`.

Format: a JSON array of

```json
{ "fn": "toBurmeseWords", "input": 52000, "expected": "ငါးသောင်းနှစ်ထောင်", "note": "optional" }
```

- `fn` is the TypeScript function name. Other languages map it to their own naming (`toBurmeseWords` → `to_burmese_words` in Rust, `ToBurmeseWords` in Go).
- `expected: null` means the input is invalid and the function must fail (throw in TypeScript, return `Err` in Rust, return a non-nil `error` in Go).
- `note` is optional and ignored by the runners. It explains why a case is there.
- Burmese text is Unicode, with combining marks in canonical order (dot below `့` U+1037 before asat `်` U+103A).

Only add cases that every implementation can represent. For example, numbers above 2^53 − 1 cannot go here, because JavaScript numbers cannot hold them exactly.

| File | Module |
|---|---|
| `number.json` | digits, Burmese number words, amount parsing |
