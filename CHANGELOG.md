# Changelog

All notable changes to this project are documented here. `@zayatjs/core`, the `zayat` crate and the Go module share one version number.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- `nrc` module in all three languages: `parseNrc` / `nrc::parse` / `nrc.Parse`, `validateNrc`, `formatNrc`, `getNrcStates`, `getNrcTownships`, `getNrcCitizenships`. Burmese, English and mixed input; disputed codes warn by default and are rejected in strict mode; ambiguous English township codes report their candidates instead of guessing.
- Shared spec `spec/nrc.json` (148 vectors).
- `scripts/nrc-codegen.mjs` (`pnpm gen`) generates each language's township table from `data/nrc/townships.json`; CI fails if they are stale.

## [0.1.0] - 2026-12-11

First release of the `number` module, implemented in TypeScript, Rust and Go with identical behavior.

### Added

- `number` module in all three languages:
  - `toMyanmarDigits` / `to_myanmar_digits` / `ToMyanmarDigits`: Arabic digits to Myanmar digits.
  - `toArabicDigits` / `to_arabic_digits` / `ToArabicDigits`: Myanmar digits to Arabic digits.
  - `toBurmeseWords` / `to_burmese_words` / `ToBurmeseWords`: numbers to Burmese words (e.g. 52000 → ငါးသောင်းနှစ်ထောင်).
  - `parseBurmeseAmount` / `parse_burmese_amount` / `ParseBurmeseAmount`: parse amounts such as "၅သိန်း" into numbers.
- Shared spec (`spec/number.json`) with 128 language-independent test vectors, run by every implementation's test suite.
- `@zayatjs/core` is now written in TypeScript and ships ESM, CommonJS and type declarations.
- Go module `github.com/zayat-dev/zayat/go` (package `number`), the first Go release.
- CI for all three languages.

[0.1.0]: https://github.com/zayat-dev/zayat/releases/tag/v0.1.0
