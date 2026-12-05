# BLA 3.8.0: repeated runs with 95% intervals

Each content type that BLA 3.8.0 hardens in this test was hardened 10 times, each time with a new seed. Each hardened build went through LASIK 0.3.2 (`be5a1b1`) and through ReClarity. Raw results: [`benchmark/results/bla-3.8.0.json`](benchmark/results/bla-3.8.0.json). Harness: [`benchmark/bench-repeat.ts`](benchmark/bench-repeat.ts). The same types and formats as [BLA 3.7.0](bla-3.7.0-results.md) were used.

Run: `bun docs/benchmark/bench-repeat.ts --bla 3.8.0=<bla> --lasik <lasik cli.js> --runs 10 --out docs/benchmark/results/bla-3.8.0.json`. Host: node v26.3.0, bun 1.4.4, load average about 20 during the run. ReClarity `684bf9a`; two later edits (summary lookup stops at the cleaned folder, shorter report code) were checked by the tests and by a file-target run, not by a second bench.

Wall time for the whole run: 1060 s (18 min). Summed per-arm build and prep time across all types: LASIK 582 s, ReClarity 136 s.

## Results

| Type | ReClarity | LASIK |
| --- | --- | --- |
| JS CommonJS | 10/10 | 0/10 |
| JS ES module | 10/10 | 0/10 |
| JS balanced | 10/10 | 0/10 |
| JS self-seal | 10/10 | 0/10 |
| JS sidecar | 10/10 | 0/10 |
| JS directives + weave | 10/10 | 0/10 |
| ASAR | 10/10 | 0/10 |
| Python source | 10/10 | 10/10 |
| SQLite | 10/10 | 10/10 |

Formats, 10 runs each:

| Format | ReClarity | LASIK |
| --- | --- | --- |
| app.evm | 10/10 | 0/10 |
| app.flutter.so | 10/10 | 0/10 |
| app.pcap | 10/10 | 0/10 |
| app.sqlite | 10/10 | 0/10 |
| go.elf | 10/10 | 0/10 |
| ledger.py | 10/10 | 0/10 |
| ledger.py312.pyc | 10/10 | 0/10 |
| ledger.py314.pyc | 10/10 | 0/10 |
| ledger.py37.pyc | 10/10 | 0/10 |
| tiny.beam | 10/10 | 10/10 |
| tiny.gguf | 10/10 | 0/10 |
| tiny.safetensors | 10/10 | 10/10 |
| tiny.wasm (`bla protect`) | 0/10 | 0/10 |
| tiny.wasm (`bla harden`) | 10/10 | 0/10 |

Format rows are hardened with `bla protect <file>`, which writes no export rename map. The last row is the same fixture hardened with `bla harden <folder>`, which writes `bla-harden-summary.json` next to the output; the clean copy is made from that folder's file.

Pass means the output equals the unhardened file byte for byte (format rows) or the JS or ASAR copy runs and matches the unhardened output (type rows). Pass rates of 10 give a 95% Wilson interval of 72.2-100%; 0 gives 0-27.8%.

## Limits

- `tiny.wasm` hardened with `bla protect` is 0/10 for both arms, and a byte-for-byte restore is not reachable. BLA renames the exports and keeps no map in the file: two originals that differ only in export names (`add`, `mul` and `plus_numbers`, `times`) give the same hardened file with the same seed (SHA-256 `28d11e28...6612`). ReClarity restores the code section and drops 9 BLA custom sections, 250 alias exports and 8 flower blocks; the 2 export names stay `ops_*`, and the sanitize report says so. A custom section of the original module (debug names, producers) is dropped by BLA 3.8.0 and cannot come back.
- With `bla harden`, the map is in `bla-harden-summary.json` (`artifacts[].wasmExportRenames`, in the original export order). When that file is in the folder of the module or in a folder above it (up to the folder that is cleaned), ReClarity restores the names and the order. The order comes back only when the map names every export of the module. That row is 10/10 for ReClarity and 0/10 for LASIK, on one fixture with 2 exports.
- The fold-js test `a call to a function with any loop is kept` times out at 5 s on the base branch too. It is pre-existing and not related to this change.
- Several tests time out at 5 s under the host load above. They pass with a 120 s timeout.

## Changes made for BLA 3.8.0

Before the clean run, three ReClarity failures on BLA 3.8.0 were fixed in `skills/anti-bla`:

- Seal digest init: a `var` whose only reads are zero tests is folded to `1`, not `0`. The fold and the seal cut now use one shared predicate (`scripts/lib/js.ts`, `scripts/lib/seal.ts`). Test: `tests/seal-digest.test.ts`.
- EVM STOP filler: BLA 3.8.0 pads `bankrupt` EVM with `0x00` instead of `0x5b`. The cleaner strips both runs (`scripts/lib/evm.ts`). Test: `tests/evm-stop-filler.test.ts`.
- Python woven decoder: BLA 3.8.0 weaves decoder calls into the customer code, and the preamble cut refused the file. The calls are now evaluated to their literal strings before the cut (`scripts/lib/pyweave.ts`, wired in `scripts/sanitize.ts`). The output equals the unhardened `ledger.py` byte for byte. Test: `tests/pyweave.test.ts`, fixture `tests/fixtures/ledger.bla380.py`.

The whole-suite run had 6 timeouts under host load. Those five files pass with a 120 s timeout (114/114).

## WASM restore (issue #181)

`skills/anti-bla/scripts/lib/wasm.ts` and `scripts/sanitize.ts`, on `tiny.wasm` hardened with BLA 3.8.0 at `bankrupt`:

- BLA 3.8.0 names its 8 appended custom sections `<family>.<4 hex>` (`pkg.manifest`, `vendor.attest`, `telemetry.lease`, `runtime.diag`, `symbol.index`, `abi.descriptor`), not `bla.*`. They are dropped when the payload has the marker of the family; `vendor.attest.*` is dropped when its text is in the manifest. A section with such a name and another payload stays.
- Export names and their order come back from `bla-harden-summary.json`. A name stays when the kind differs, when a JS file in the folder names it, or when the old name would collide with another export.
- Tests: `tests/restore-wasm.test.ts`; fixtures `tests/fixtures/restore-wasm/bla380-r1x1` and `bla380-r2x2` (the hardened module, gzip, and its summary).
