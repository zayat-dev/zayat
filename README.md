# Zayat (ဇရပ်)

> Myanmar public data & text tools for developers — one maintained source, available in TypeScript, Go and Rust.

A *zayat* is a public rest house built for anyone to use, free. This project aims to be the same for developers building for Myanmar: the data and helpers every Myanmar app ends up rewriting, collected once, tested, and kept up to date.

## Why

Myanmar developer tooling today is scattered across many small libraries — one per language, often unmaintained, each with its own copy of the same data. Zayat rebuilds this from primary public sources with:

- **A reproducible data pipeline** — data is pulled from source, validated and versioned, not copied once and left to go stale.
- **One shared spec** — language-independent test vectors, so every implementation gives the same answer.
- **Modern packaging** — TypeScript-first, zero dependencies, works in Node, Deno, Bun, browsers and edge runtimes.

## Modules (planned)

| Module | What it does |
|---|---|
| `number` | Myanmar ↔ Arabic digits, numbers to Burmese words, parsing amounts like "၅သိန်း" |
| `currency` | Kyat formatting and amounts in words |
| `phone` | Validate and normalize Myanmar mobile numbers, detect operator |
| `nrc` | Parse, validate and format NRC numbers; data for NRC form inputs (EN/MM). Implemented, unreleased |
| `geo` | States/regions → districts → townships, EN/MM names, coordinates |
| `postal` | Postal code lookup |
| `text` | Zawgyi detection & conversion, normalization, Burmese sorting |
| `segment` | Syllable and word segmentation |
| `calendar` | Myanmar calendar, full-moon days, public holidays |

## Languages

| Language | Package | Status |
|---|---|---|
| TypeScript / JavaScript | [`@zayatjs/core`](https://www.npmjs.com/package/@zayatjs/core) (more `@zayatjs/*` packages coming) | 🚧 v0.1.0 published (`number` module) |
| Go | [`github.com/zayat-dev/zayat/go`](https://pkg.go.dev/github.com/zayat-dev/zayat/go/number) | 🚧 v0.1.0 tagged (`number` module) |
| Rust | [`zayat`](https://crates.io/crates/zayat) on crates.io | 🚧 v0.1.0 published (`number` module) |

A REST API, CLI and MCP server (for AI assistants) are planned on top of the same data.

## Quick start

```bash
npm install @zayatjs/core
```

```js
import { toMyanmarDigits, toArabicDigits } from "@zayatjs/core";

toMyanmarDigits(2026); // "၂၀၂၆"
toArabicDigits("၁၂၃"); // "123"
```

```toml
# Cargo.toml
[dependencies]
zayat = "0.1.0"
```

```bash
go get github.com/zayat-dev/zayat/go@v0.1.0
```

```go
import "github.com/zayat-dev/zayat/go/number"

number.ToMyanmarDigits("2026")             // "၂၀၂၆"
number.ToArabicDigits("၁၂၃")               // "123"
number.ToBurmeseWords(52000)               // "ငါးသောင်းနှစ်ထောင်"
n, err := number.ParseBurmeseAmount("၅သိန်း") // 500000, nil
```

### NRC (unreleased)

```js
import { parseNrc, validateNrc, formatNrc, getNrcTownships } from "@zayatjs/core";

parseNrc("12/OuKaTa(N)123456");
// { state: 12, township: "ဥကတ", citizenship: "နိုင်", number: "123456" }
formatNrc(parseNrc("12/oukata (n) 123456"), "mm"); // "၁၂/ဥကတ(နိုင်)၁၂၃၄၅၆"
validateNrc("13/MaNaTa(N)123456"); // { status: "valid_with_warning", reason: "DISPUTED_TOWNSHIP", ... }
parseNrc("13/MaYaNa(N)123456"); // throws NrcError AMBIGUOUS_TOWNSHIP, candidates ["မယန", "မရန"]
getNrcTownships(12); // [{ mm: "ကကက", en: "KaKaKa", status: "confirmed" }, ...]
```

Rust: `zayat::nrc::parse`, `validate`, `format`, … · Go: `nrc.Parse`, `nrc.Validate`, `nrc.Format`, … (package `github.com/zayat-dev/zayat/go/nrc`).

Township codes come from [`data/nrc/townships.json`](data/nrc/townships.json) ([report](data/nrc/REPORT.md)); each language's table is generated from it with `pnpm gen`.

## Repository layout

```
data/       versioned JSON produced by the pipeline
spec/       shared test vectors (input → expected output)
pipeline/   scripts that fetch and validate data from public sources
scripts/    code generation (NRC tables for every language)
js/         TypeScript packages (js/packages/core = @zayatjs/core)
go/         Go module
rust/       Rust crate (zayat)
```

## Development

```bash
pnpm install
pnpm build && pnpm test      # TypeScript
cd rust && cargo test        # Rust
cd go && go test ./...       # Go
```

All test suites run the same vectors in `spec/`.

## Status

Early development. Watch the repo to follow progress.

## License

[MIT](./LICENSE)
