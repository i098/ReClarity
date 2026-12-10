# Measured comparison

Plain REA, REA + [LASIK](https://github.com/pktq/lasik) 0.3.2 (`be5a1b1`) and REA + ReClarity, on the same BLA-hardened builds. The harness is [`docs/benchmark/bench-lasik.ts`](benchmark/bench-lasik.ts); raw results are in [`docs/benchmark/results/`](benchmark/results) (`before.json`: ReClarity at `92fa888`, the base commit, with this harness copied over it, so it records `+dirty`; `after.json`: ReClarity at `287f54e` plus the uncommitted `before.json`, so it also records `+dirty`. Each file records the full commit SHA). The test does not run REA or an agent. A prepared copy counts as **correct** when the program gives the same output as on the unhardened app (the oracles `fixtures/check.cjs` and `check_py.py`, a SQLite view query); a copy that crashes or answers differently is wrong, however small it is. Samples: BLA 3.2.1 and 3.5.9, five JS seeds each (`s1 s2 s3 s4all s5bal`), plus one ASAR + Python + SQLite release per version. Host load was 190 to 295 during the runs, so times are only comparable inside one run. One run per cell.

## BLA 3.8.0

Each type was hardened 10 times with new seeds; the tables give passes of 10 with a 95% Wilson interval. Method, per-type rows and limits: [bla-3.8.0-results.md](bla-3.8.0-results.md). Raw results: [`bla-3.8.0.json`](benchmark/results/bla-3.8.0.json).

| BLA | Content | ReClarity pass (95% CI) | LASIK pass (95% CI) |
| --- | --- | --- | --- |
| 3.8.0 | 6 JS types (CommonJS, ES module, balanced, self-seal, sidecar, directives + weave) | **60 of 60** (each type 10/10, 72.2-100%) | 0 of 60 (each type 0/10, 0-27.8%) |
| 3.8.0 | ASAR | **10/10** (72.2-100%) | 0/10 (0-27.8%) |
| 3.8.0 | Python source | **10/10** (72.2-100%) | 10/10 (72.2-100%) |
| 3.8.0 | SQLite | **10/10** (72.2-100%) | 10/10 (72.2-100%) |

Formats on BLA 3.8.0, 10 runs each: ReClarity 10/10 on 13 of 13 formats, with WASM hardened by the default command `bla harden` (it writes `bla-harden-summary.json` next to the output; LASIK 0/10 there). With `bla protect`, WASM is 0/10 for both arms, because BLA keeps no export rename map in the file (proof: [bla-3.8.0-results.md](bla-3.8.0-results.md#limits)). LASIK 10/10 on 2 of 13 formats (`tiny.beam`, `tiny.safetensors`). Full table: [bla-3.8.0-results.md](bla-3.8.0-results.md).

Wall time for the run: 868 s. Per-arm build and prep time summed over all types: LASIK 615 s, ReClarity 142 s.

## History

### BLA 3.10.0

Formats on BLA 3.10.0, the format rows re-measured after the SQLite version-field fix (`bla-3.10.0.json`): ReClarity restored 10 of 13 formats; the three `.pyc` rows stayed failed (`changed`). The LASIK cells are the recorded 3.10.0 values (same pinned binary and fixtures).

| Format | ReClarity | LASIK | Pass means |
| --- | --- | --- | --- |
| EVM | restored | restored | output equals the unhardened file byte for byte |
| Flutter `.so` | restored | changed | output equals the unhardened file byte for byte |
| PCAP | restored | restored | output equals the unhardened file byte for byte |
| SQLite | restored | changed | output equals the unhardened file byte for byte |
| Go ELF | restored | changed | output equals the unhardened file byte for byte |
| Python source | unchanged | changed | output equals the unhardened file byte for byte |
| `.pyc` 3.7 | changed | unchanged | output equals the unhardened file byte for byte |
| `.pyc` 3.12 | changed | changed | output equals the unhardened file byte for byte |
| `.pyc` 3.14 | changed | changed | output equals the unhardened file byte for byte |
| BEAM | restored | restored | output equals the unhardened file byte for byte |
| GGUF | restored | restored | output equals the unhardened file byte for byte |
| safetensors | restored | restored | output equals the unhardened file byte for byte |
| WASM | restored | restored | output equals the unhardened file byte for byte |

The recorded 3.10.0 run showed SQLite as `changed`; that was the SQLite library-version field, not BLA hardening or a restore loss. The field at header offset 96 holds the SQLite version that last wrote the file: that run used Bun 1.4.5 (SQLite 3.54.1) against a fixture written by 3.53.4, so 2 bytes differ. The bench now compares a SQLite restore apart from that field (as `restore-sqlite.test.ts` always did), and the re-measured row is `restored`. BLA 3.10.0's SQLite honey has the same shape as 3.9.0 (five tables, one view, one transaction), which the restore-sqlite tests already pin.

The two `.pyc` rows the 3.10.0 run reported as `unchanged` (3.7 and 3.12) were not improvements: `unchanged` means the output is the hardened input, so the cleaner did not run (that host had no python3.7 or python3.12). Re-measured with both interpreters on PATH, both rows are `changed` again, as in 3.9.0. Neither is `restored`: BLA weaves decoy code objects into the marshal tree, so a byte-exact re-marshal is not possible; only the trailer-only honey of the older shapes restores byte-exactly.

### BLA 3.7.0

Each type was hardened 10 times with new seeds; the tables give passes of 10 with a 95% Wilson interval. Method, per-type rows and limits: [bla-3.7.0-results.md](bla-3.7.0-results.md). Raw results: [`bla-3.7.0.json`](benchmark/results/bla-3.7.0.json) (ReClarity `d2313b7`, LASIK 0.3.2 `be5a1b1`, run by [`bench-repeat.ts`](benchmark/bench-repeat.ts)).

| BLA | Content | ReClarity pass (95% CI) | LASIK pass (95% CI) |
| --- | --- | --- | --- |
| 3.7.0 | 6 JS types (CommonJS, ES module, balanced, self-seal, sidecar, directives + weave) | **60 of 60** (each type 10/10, 72.2-100%) | 0 of 60 (each type 0/10, 0-27.8%; self-seal crashes, the rest give wrong output) |
| 3.7.0 | ASAR | **10/10** (72.2-100%) | 0/10 (0-27.8%), wrong output |
| 3.7.0 | Python source | **10/10** (72.2-100%) | 10/10 (72.2-100%) |
| 3.7.0 | SQLite | **10/10** (72.2-100%) | 10/10 (72.2-100%) |

![ReClarity and LASIK on BLA 3.7.0, 10 seeds per type: of 60 JS builds, LASIK gives 0 correct copies and ReClarity 60; of 30 release files, LASIK gives 20 and ReClarity 30](lasik-vs-reclarity.svg)

Formats on BLA 3.7.0, 10 runs each. `restored` means the output is byte-for-byte equal to the unhardened file. `changed` means bytes were removed but the original did not come back. `unchanged` means the output is the hardened input. Each format gave the same result in all 10 runs.

| Format | ReClarity | LASIK | Pass means |
| --- | --- | --- | --- |
| GGUF | 10/10 restored | 0/10 changed | output equals the unhardened file byte for byte |
| safetensors | 10/10 restored | 10/10 restored | output equals the unhardened file byte for byte |
| BEAM | 10/10 restored | 10/10 restored | output equals the unhardened file byte for byte |
| EVM | 10/10 restored | 10/10 restored | output equals the unhardened file byte for byte |
| WASM (`bla protect`) | 0/10 changed | 0/10 changed | output equals the unhardened file byte for byte |
| WASM (`bla harden`) | 10/10 restored | 0/10 changed | output equals the unhardened file byte for byte |
| SQLite (single file) | 10/10 restored | 0/10 changed | output equals the unhardened file byte for byte |
| `.pyc` 3.7 | 10/10 restored | 0/10 unchanged | output equals the unhardened file byte for byte |
| `.pyc` 3.12 | 10/10 restored | 0/10 unchanged | output equals the unhardened file byte for byte |
| `.pyc` 3.14 | 10/10 restored | 0/10 unchanged | output equals the unhardened file byte for byte |
| PCAP | 10/10 restored | 0/10 unchanged | output equals the unhardened file byte for byte |
| Go ELF | 10/10 restored | 0/10 unchanged | output equals the unhardened file byte for byte |
| Flutter `.so` | 10/10 restored | 0/10 unchanged | output equals the unhardened file byte for byte |
| Python source | 10/10 restored | 0/10 unchanged | output equals the unhardened file byte for byte |

The WASM `bla harden` row was measured on 2026-12-05 with ReClarity `48296ff`: the two WASM rows of [`bench-repeat.ts`](benchmark/bench-repeat.ts) were run alone, 10 seeds, BLA 3.7.0; it is not in `bla-3.7.0.json`. BLA 3.7.0 writes `bla-harden-summary.json` too, so the export names and their order come back. With `bla protect` (the other WASM row, as recorded) the 2 export names stay `ops_*`: BLA keeps no map ([proof](bla-3.8.0-results.md#limits)).

Full method: [bla-3.7.0-results.md](bla-3.7.0-results.md#results).

Older results, kept as history (one run per cell; BLA version in the first column):

Correct answers, of 5 JS seeds and of the 3 release files (ASAR, Python, SQLite):

| BLA | Arm | JS seeds correct | Release files correct | Release ASAR header (REA admits up to 16 MiB) |
| --- | --- | --- | --- | --- |
| 3.2.1 | plain | 5 of 5 | 3 of 3 | 17.4 MB: refused |
| 3.2.1 | LASIK | 0 of 5 (crash) | 2 of 3 (ASAR crash) | 1 KB |
| 3.2.1 | ReClarity before | 4 of 5 | 3 of 3 | 0.7 KB |
| 3.2.1 | ReClarity after | **5 of 5** | **3 of 3** | 0.7 KB |
| 3.5.9 | plain | 5 of 5 | 3 of 3 | 20.0 MB: refused |
| 3.5.9 | LASIK | 0 of 5 (4 wrong, 1 crash) | 2 of 3 (ASAR wrong) | 20.0 MB: refused |
| 3.5.9 | ReClarity before | 5 of 5 | 3 of 3 | 4.2 MB |
| 3.5.9 | ReClarity after | **5 of 5** | **3 of 3** | 4.2 MB |
| 3.6.1 | LASIK | 0 of 5 (4 wrong, 1 crash) | 2 of 3 (ASAR wrong) | 20.0 MB: refused |
| 3.6.1 | ReClarity (`bla-3.6.1.json`) | **5 of 5** | **3 of 3** | 0.7 KB |

"Plain" is correct by construction: the build is not changed. What plain gets wrong is the REA step: the ASAR is refused above the cap, and all decoy text stays. Words left that REA may read as evidence (BLA lure words, JS seed `s1`, Python, SQLite):

| BLA | Arm | `s1` bytes | `s1` lure words | Python bytes | Python lure words | SQLite lure words |
| --- | --- | --- | --- | --- | --- | --- |
| 3.5.9 | plain | 661465 | 152 | 44907 | 45 | 18 |
| 3.5.9 | LASIK | 585172 (wrong) | 85 | 44907 | 45 | 17 |
| 3.5.9 | ReClarity before | 661465 | 152 | 44907 | 45 | 0 |
| 3.5.9 | ReClarity after | **423701** | **107** | **1231** | **0** | 0 |
| 3.2.1 | plain | 414602 | 232 | 41121 | 48 | 30 |
| 3.2.1 | LASIK | 2794 (crash) | 0 | 1183 | 0 | 0 |
| 3.2.1 | ReClarity before | 129734 | 79 | 41121 | 48 | 0 |
| 3.2.1 | ReClarity after | 129734 | 79 | 1185 | 0 | 0 |

Time to prepare one build (ms, one run under load; ReClarity Python includes the sandbox coverage run that its Python cleaning needs):

| BLA | Arm | JS `s1` | Release (ASAR + SQLite) | Python |
| --- | --- | --- | --- | --- |
| 3.5.9 | LASIK | 17971 | 5318 | 5318 (same run) |
| 3.5.9 | ReClarity after | 2199 | 1601 | 3271 |
| 3.5.9 | ReClarity after, release + Python runs | | 4872 | (sum) |
| 3.2.1 | LASIK | 7386 | 4922 | 4922 (same run) |
| 3.2.1 | ReClarity after | 985 | 1087 | 3811 |
| 3.2.1 | ReClarity after, release + Python runs | | 4898 | (sum) |

Like for like (one release directory), ReClarity needs two runs: on 3.5.9 4872 ms against LASIK 5318 ms; on 3.2.1 4898 ms against 4922 ms. These are near ties at host load 168. On the JS seeds ReClarity is faster in every recorded cell.

Formats, 13 BLA fixtures (EVM, Flutter, PCAP, SQLite, Go ELF, Python source, `.pyc` 3.7, 3.12 and 3.14, BEAM, GGUF, safetensors, WASM). A format is *restored* when the output equals the unhardened file byte for byte: plain 0, LASIK 6, ReClarity 8. The BLA 3.6.1 run (`bla-3.6.1.json`) gives ReClarity 2 changed and 3 unchanged, and LASIK 6 changed and 1 unchanged. `before.json` and `after.json` give the same 13 results in both files: ReClarity 4 changed and 1 unchanged.

What this change did, from `before.json` to `after.json`:

- BLA 3.5.x JS: ReClarity folded nothing on 3.5.9 and now removes 34.7 to 36 percent of the bytes of `s1 s2 s3 s5bal`, behaviour equal on all.
- BLA 3.5.x Python: 44907 to 1231 bytes, behaviour equal. LASIK left this file unchanged.
- A multi-file `--self-seal` build (`s4all`) crashed after ReClarity on 3.2.1. ReClarity reported `selfSealed`, folded a copy and marked it `readView`: REA could read the folded copy, and the copy did not run (the seal fails when any byte changes). The sizes in this table were measured before this change and were not measured again. On 3.6.1 (`bla-3.6.1.json`) it gives a copy of `s4all` that runs and gives the same output as the unhardened app: 694173 B to 464544 B.
- `scan.ts` now notes when a build uses shapes newer than the pinned BLA 3.2.2.
- Weekly check: [`bla-newest.yml`](../.github/workflows/bla-newest.yml) runs the benchmark with REA 6.10.1 (`--rea`, each REA run bound by `--rea-seconds 1500`) on the `bla-agents` release it fetches. It fails when a JS seed or release file that ReClarity got right is lost, or when REA's status on the clean copy is worse than in the latest recorded run (`limit` in `bla-3.6.1.json`). A run without a REA status is not a failure.

Limits: the BLA 3.7.0 results are 10 seeds per type on one host (load 54.4), one fixture app, one release, no REA run, and the LASIK and ReClarity versions named above. The older rows: one run per cell; five seeds; one host under heavy load for 3.2.1 and 3.5.9, and one other host for 3.6.1; one release per BLA version; "correct" means the oracle output, not an agent's final answer. ReClarity on 3.5.9 still leaves 79 to 111 lure words per JS seed; on 3.6.1 it leaves 98 on `s4all` and 3 on each other seed. LASIK's own claims were not tested beyond the builds above.

## Reproduce

The run below gives the BLA 3.6.1 row of the history table. For BLA 3.7.0, see the last step. It needs a Linux host (the coverage step uses `bwrap`) with these tools:

| Need | Version of the recorded run |
| --- | --- |
| [Bun](https://bun.sh) | 1.4 |
| Node.js and `python3` | Node 22 or later |
| `bla` | `bla-agents` 3.6.1 (3.7.0 for the repeated run) |
| LASIK | 0.3.2, commit `be5a1b1077dc86bb226d1e2ac3b78ba5b6f6825c`, built with `npm` |
| REA (optional) | `rea-agents` 6.10.1. Without `--rea` the run skips the REA status |

```bash
git clone https://github.com/i098/ReClarity.git && cd ReClarity
bun install --frozen-lockfile && (cd skills/anti-bla && bun install --frozen-lockfile)
mkdir -p /tmp/tools && (cd /tmp/tools && bun add bla-agents@3.6.1 rea-agents@6.10.1 && git clone https://github.com/pktq/lasik \
  && git -C lasik checkout be5a1b1077dc86bb226d1e2ac3b78ba5b6f6825c && cd lasik && npm ci --ignore-scripts && npm run build)
export PATH="/tmp/tools/node_modules/.bin:$PATH"
bun docs/benchmark/bench-lasik.ts --bla "$(bla --version)=$(command -v bla)" --lasik /tmp/tools/lasik/dist/cli.js \
  --work /tmp/bench --rea "rea analyze-javascript-application {target}" --rea-seconds 1500 --out /tmp/bench.json
bun docs/benchmark/compare.ts /tmp/bench.json
```

- **Result.** The JSON lands at `--out` (`/tmp/bench.json`). The recorded results are in `docs/benchmark/results/`. Without `--out` the script prints the lines only.
- **Compare.** `compare.ts` checks the new file against the latest recorded result and prints `no regression` or the lost cells. This is what the weekly workflow [`bla-newest.yml`](../.github/workflows/bla-newest.yml) runs, with the newest `bla-agents`.
- **Run time.** The command above took 174 s on a host at load 32 (2026-11-30): 5 JS seeds, 3 release files, 13 formats and one REA run. Install of the tools is extra. A REA run is bound by `--rea-seconds`.
- **BLA 3.7.0 (10 seeds per type).** Install `bla-agents@3.7.0` in place of 3.6.1, then run `bun docs/benchmark/bench-repeat.ts --bla 3.7.0=$(command -v bla) --lasik /tmp/tools/lasik/dist/cli.js --work /tmp/rep --runs 10 --out /tmp/bla-3.7.0.json`.
- **Other BLA versions.** Give `--bla` more than once, for example `--bla 3.5.9=<bla> --bla 3.2.1=<bla>` (the 3.2.1 and 3.5.9 rows of `before.json` and `after.json`).
- **Not reproduced.** Times are one run each and change with load. The 3.2.1 and 3.5.9 rows need those `bla-agents` versions.
