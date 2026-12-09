# LASIK vs ReClarity: measured comparison on identical BLA-hardened builds

This folder holds a reproducible, measured side-by-side test.

Same hardened inputs for every arm: BLA 3.6.1 protect/harden at `--intensity bankrupt`, seeds `s1`-`s3`.
Three arms per input:

- `plain`: REA reads the hardened build as it is.
- `lasik`: REA reads the LASIK heal output.
- `reclarity`: REClarity `run.ts` prepares a clean copy and REA reads it.

Score per arm against ground truth from the unhardened program (the fixture's real functions: price, license, classify, Cart totals, and the SQLite view):

- correct answer: `equal` / `diff` / `crash` / `tool-failed`
- wall time (ms)
- Python source is prepared with ReClarity coverage cleaning (`prepare(..., coverage)`), the product's documented path for Python.
- `prep ms` = tool prep alone (ReClarity clean copy, no REA; LASIK heal). `rea ms` = REA wall time on that output (inside prep for the ReClarity arm: `run()` includes REA). `e2e ms` = prep + REA until the answer.
- REA exit: `ok` / `limit` / `failed` / `n/a` (REA 6.10.1 has no Python analysis command)
- output size (bytes) and BLA trap words left

Other formats: every format with a realistic BLA-hardened twin in the repo fixtures is byte-compared to its unhardened twin (`restored` / `changed` / `unchanged` / `tool-failed`).

## Run

```sh
bun docs/benchmark/lasik-compare/run.ts \
  --bla <bla cli.js> \
  --lasik <lasik dist/cli.js> \
  --rea 'node <rea>/scripts/rea.mjs analyze-javascript-application {target}' \
  --work /tmp/lasik-before-work \
  --out docs/benchmark/lasik-compare/results/before.json \
  --md docs/benchmark/lasik-compare/results/before.md
```

Pinned versions of the recorded runs:

- BLA 3.6.1 (bla-agents), built from `dd9e72f53ad97e3eb228523ad25295029107bb63`
- LASIK 0.3.2 (lasik-agents), `be5a1b1077dc86bb226d1e2ac3b78ba5b6f6825c`
- REA 6.10.1 (rea-agents)
- Node v26.3.0, Bun 1.4.4, Linux x64

REA runs are capped at `--rea-seconds` (default 240 s); a run that does not end in time is killed and recorded `failed`.

## Results

- `results/before.json` + `results/before.md`: measurement on the baseline ReClarity (first commit of this folder).
- `results/after.json` + `results/after.md`: measurement after the fixes in this PR.
