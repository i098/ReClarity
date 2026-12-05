# BLA 3.8.0: repeated runs with 95% intervals

Each content type that BLA 3.8.0 hardens in this test was hardened 10 times, each time with a new seed. Each hardened build went through LASIK 0.3.2 (`be5a1b1`) and through ReClarity. Raw results: [`benchmark/results/bla-3.8.0.json`](benchmark/results/bla-3.8.0.json). Harness: [`benchmark/bench-repeat.ts`](benchmark/bench-repeat.ts). The same types and formats as [BLA 3.7.0](bla-3.7.0-results.md) were used.

Run: `bun docs/benchmark/bench-repeat.ts --bla 3.8.0=<bla> --lasik <lasik cli.js> --runs 10 --out docs/benchmark/results/bla-3.8.0.json`. Host: node v26.3.0, bun 1.4.4, load average about 56 during the run.

Wall time for the whole run: 1378 s (23 min). Summed per-arm build and prep time across all types: LASIK 676 s, ReClarity 168 s.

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
| tiny.wasm | 0/10 | 0/10 |

Pass means the output equals the unhardened file byte for byte (format rows) or the JS or ASAR copy runs and matches the unhardened output (type rows). Pass rates of 10 give a 95% Wilson interval of 72.2-100%; 0 gives 0-27.8%.

## Limits

- `tiny.wasm` is 0/10 for both arms. This is the known WASM gap; it is not fixed here.
- The fold-js test `a call to a function with any loop is kept` times out at 5 s on the base branch too. It is pre-existing and not related to this change.
- Several tests time out at 5 s under the host load above. They pass with a 120 s timeout.

## Changes made for BLA 3.8.0

Before the clean run, three ReClarity failures on BLA 3.8.0 were fixed in `skills/anti-bla`:

- Seal digest init: a `var` whose only reads are zero tests is folded to `1`, not `0`. The fold and the seal cut now use one shared predicate (`scripts/lib/js.ts`, `scripts/lib/seal.ts`). Test: `tests/seal-digest.test.ts`.
- EVM STOP filler: BLA 3.8.0 pads `bankrupt` EVM with `0x00` instead of `0x5b`. The cleaner strips both runs (`scripts/lib/evm.ts`). Test: `tests/evm-stop-filler.test.ts`.
- Python woven decoder: BLA 3.8.0 weaves decoder calls into the customer code, and the preamble cut refused the file. The calls are now evaluated to their literal strings before the cut (`scripts/lib/pyweave.ts`, wired in `scripts/sanitize.ts`). The output equals the unhardened `ledger.py` byte for byte. Test: `tests/pyweave.test.ts`, fixture `tests/fixtures/ledger.bla380.py`.

The whole-suite run had 6 timeouts under host load. Those five files pass with a 120 s timeout (114/114).
