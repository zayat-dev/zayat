# pipeline

Scripts that fetch data from primary public sources, validate it and write versioned JSON to [`data/`](../data).

Each script should be reproducible: running it again with the same source gives the same output, and it records the source URL and retrieval date next to the data.

Scripts are plain Node.js (no dependencies). Run them from the repository root:

| Script | Writes | Sources |
|---|---|---|
| `node pipeline/nrc/townships.mjs` | `data/nrc/townships.json` | community NRC lists on GitHub, pinned by commit and SHA-256 (see `data/nrc/REPORT.md`) |
