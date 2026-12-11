# data

Versioned JSON datasets produced by [`pipeline/`](../pipeline) (for example: states, regions and townships, postal codes, NRC township codes, public holidays).

Files here are generated output. Do not edit them by hand: change the pipeline and regenerate. Each dataset will record its source and when it was fetched.

| Dataset | Produced by | Notes |
|---|---|---|
| [`nrc/townships.json`](nrc/townships.json) | [`pipeline/nrc/townships.mjs`](../pipeline/nrc/townships.mjs) | NRC township codes (state, Burmese, English), cross-checked across community lists. Method, sources and open questions: [`nrc/REPORT.md`](nrc/REPORT.md). |
