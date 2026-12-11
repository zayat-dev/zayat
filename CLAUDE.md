# Zayat: project rules

Myanmar public data & text tools. One shared spec, several language implementations. See README.md for the module plan.

## Layout

- `js/packages/core`: `@zayatjs/core` (TypeScript in `src/`, built with tsup to ESM + CJS + .d.ts, tested with vitest)
- `rust/`: the `zayat` crate
- `go/`: Go module `github.com/zayat-dev/zayat/go`, one package per module (`go/number`)
- `spec/`: language-independent test vectors (`{ "fn", "input", "expected" }`); see spec/README.md
- `data/`: generated, versioned JSON. Never edit by hand.
- `pipeline/`: scripts that produce `data/` from public sources

Commands: `pnpm install`, `pnpm build`, `pnpm test`, `pnpm lint`; Rust: `cd rust && cargo test`; Go: `cd go && go test ./...`.

## Rules

- **Same behavior everywhere.** Every public function exists in every language with identical results. Behavior is defined by `spec/*.json`, and every implementation's tests must load and run those files. Change the spec first, then the implementations.
- **The spec is reviewed by a native Burmese speaker.** When spelling or convention is uncertain (e.g. ခုနစ် vs ခုနှစ်, zero, very large numbers), do not guess silently: mark the vector with a `"note": "open question: …"` and list it for the maintainer to decide.
- Burmese text uses Unicode (not Zawgyi), with marks in canonical order (dot below U+1037 before asat U+103A).
- **Zero runtime dependencies** in published packages. Dev dependencies are fine.
- **npm scope:** all JS packages are `@zayatjs/*` (npm blocks the unscoped name `zayat`). The Rust crate is `zayat`.
- **Versions** of `@zayatjs/core`, the `zayat` crate and the Go module move together. The Go module lives in a subdirectory, so its release tags must be prefixed: `go/v0.1.0`, not `v0.1.0`.
- **Never publish** (npm publish / cargo publish) unless the maintainer explicitly asks.
- NRC township tables (`js/packages/core/src/nrc/data.ts`, `rust/src/nrc/data.rs`, `go/nrc/data.go`) are generated from `data/nrc/townships.json` by `pnpm gen` (`scripts/nrc-codegen.mjs`). Never edit them by hand.
- Shared vocabulary lives in `js/packages/core/src/number/vocab.ts`, `rust/src/number/vocab.rs` and `go/number/vocab.go`. Keep them in sync.

## Git

- Small, logical commits.
- Commit messages must **never** include a `Co-Authored-By` line or any AI attribution.
- Do not push unless asked.
