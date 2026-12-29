# Measured comparison

This page holds results from recorded runs only.
Every table names its source file in [`docs/benchmark/results/`](benchmark/results) or [`docs/benchmark/lasik-compare/results/`](benchmark/lasik-compare/results).
Arms: plain REA, REA + [LASIK](https://github.com/pktq/lasik) 0.3.2 (`be5a1b1`) and REA + ReClarity, on BLA-hardened builds.
A prepared copy counts as **correct** when the program gives the same output as on the unhardened app (the oracles `fixtures/check.cjs` and `check_py.py`, a SQLite view query).
A copy that crashes or answers differently is wrong, however small the difference is.
A format is *restored* when the output equals the unhardened file byte for byte.
Times are single runs on one host, so they change with load.

## BLA 3.15.0 (newest)

Source: [`bla-3.15.0.json`](benchmark/results/bla-3.15.0.json), recorded 2026-12-28 by the automatic release run with ReClarity `060e7ef` and LASIK 0.3.2 (`be5a1b1`). Host load1 was 0.75. Each cell is one recorded run.

JS app, 5 seeds (`versions["3.15.0"].js`). The values below are from the 2026-12-28 BLA 3.15.0 run. Each cell lists behaviour, bytes after, preparation time and lure words left.

| Seed | plain | LASIK | ReClarity |
| --- | --- | --- | --- |
| s1 | equal, 684180 (684180), 0 ms, 148 | **diff**, 624519, 5277 ms, 92 | equal, 98845, 1184 ms, 0 |
| s2 | equal, 682254 (682254), 0 ms, 155 | **diff**, 619450, 5209 ms, 93 | equal, 99029, 896 ms, 0 |
| s3 | equal, 686754 (686754), 0 ms, 150 | **diff**, 622938, 5245 ms, 95 | equal, 98816, 836 ms, 1 |
| s4all | equal, 706708 (706708), 0 ms, 148 | **crash**, 647989, 5500 ms, 115 | equal, 347664, 816 ms, 93 |
| s5bal | equal, 293979 (293979), 0 ms, 105 | **diff**, 270957, 2561 ms, 66 | equal, 53448, 401 ms, 1 |

On the 2026-12-28 BLA 3.15.0 run, plain REA was correct on 5 of 5 seeds, LASIK on 0 of 5, and ReClarity on 5 of 5. ReClarity preparation was faster on every JS seed.

Release files (`versions["3.15.0"].release`). These values are from the 2026-12-28 BLA 3.15.0 run.

| File | plain | LASIK | ReClarity |
| --- | --- | --- | --- |
| ASAR (`asar`) | equal, 23792956, 0 ms; header 19813916 B | **diff**, 23585307, 3188 ms; header 19810623 B | equal, 98967, 1248 ms; header 683 B |
| Python source (`python`) | equal, 47309, 0 ms, 44 | equal, 47309 (unchanged), 3188 ms, 44 | equal, 1189, 3578 ms, 0 |
| SQLite (`sqlite`) | equal, 49152, 0 ms, 18 (6 non-user objects left) | equal, 49152 (unchanged), 3188 ms, 17 (4 left) | equal, 12288, 1248 ms, 0 (0 left) |

On the 2026-12-28 BLA 3.15.0 run, ReClarity was correct on 3 of 3 release files and LASIK on 2 of 3. LASIK was faster to prepare Python (3188 ms against 3578 ms for ReClarity). ReClarity was faster to prepare ASAR and SQLite.

Formats, 13 fixtures (`formats`). These values are from the 2026-12-28 BLA 3.15.0 run.

| Arm | restored | changed | unchanged |
| --- | --- | --- | --- |
| plain | 0 | 0 | 13 |
| LASIK | 6 | 6 | 1 |
| ReClarity | 8 | 1 | 4 |

- ReClarity restored 8 of 13 formats in the 2026-12-28 BLA 3.15.0 run: `app.bla.evm`, `app.bla.pcap`, `app.bla.sqlite`, `go.bla.elf`, `tiny.bla.beam`, `tiny.bla.gguf`, `tiny.bla.safetensors` and `tiny.bla.wasm`.
- ReClarity changed `ledger.py314.bla.pyc` and left `app.bla.flutter.so`, `ledger.bla.py`, `ledger.py312.bla.pyc` and `ledger.py37.bla.pyc` unchanged in the 2026-12-28 BLA 3.15.0 run.
- LASIK restored 6 of 13 formats in the 2026-12-28 BLA 3.15.0 run: `app.bla.evm`, `app.bla.pcap`, `tiny.bla.beam`, `tiny.bla.gguf`, `tiny.bla.safetensors` and `tiny.bla.wasm`.
- REA status on the ReClarity clean copy was `limit` with verdict `limited-real` in the 2026-12-28 BLA 3.15.0 run. The result file records no REA time or end-to-end time.

The Python sandbox coverage path now runs coverage collection and report conversion in one sandbox invocation. A same-host repeated fixture measurement changed the median from 2890 ms before the change to 2669 ms after it, with exit code 0 and one covered file on every run.

## History: BLA 3.10.2

Source: [`bla-3.10.2.json`](benchmark/results/bla-3.10.2.json), recorded 2026-12-11 by the automatic release run with ReClarity `d68e66a`, LASIK 0.3.2 (`be5a1b1`), host load1 1.56 (`host.load1`).

**This file has 1 run per cell: 5 JS seeds, 1 ASAR, 1 Python file, 1 SQLite file and 13 format files.**
It has no repeated runs and no confidence intervals.

JS app, 5 seeds (`versions["3.10.2"].js`). Cell: output behaviour, bytes after (before), prep ms, BLA lure words left.

| Seed | plain | LASIK | ReClarity |
| --- | --- | --- | --- |
| s1 | equal, 674491 (674491), 0 ms, 148 | **diff**, 614735, 3488 ms, 92 | equal, 98366, 790 ms, 0 |
| s2 | equal, 674845 (674845), 0 ms, 155 | **diff**, 611952, 3158 ms, 93 | equal, 98120, 585 ms, 0 |
| s3 | equal, 677805 (677805), 0 ms, 150 | **diff**, 613911, 3309 ms, 95 | equal, 98857, 629 ms, 1 |
| s4all | equal, 710647 (710647), 0 ms, 148 | **crash**, 651825, 3599 ms, 115 | equal, 344172, 590 ms, 93 |
| s5bal | equal, 293074 (293074), 0 ms, 105 | **diff**, 270023, 1548 ms, 66 | equal, 53655, 309 ms, 1 |

Correct: plain 5 of 5 (not changed), LASIK 0 of 5 (4 wrong output, 1 crash), ReClarity 5 of 5.
ReClarity prep is faster than LASIK prep on all 5 seeds (309-790 ms against 1548-3599 ms).
`s4all` keeps 93 lure words after ReClarity.
Prep here does not include REA.

Release files (`versions["3.10.2"].release`). Cell: output behaviour, bytes after (before), prep ms, lure words left.

| File | plain | LASIK | ReClarity |
| --- | --- | --- | --- |
| ASAR (`asar`) | equal, 24465492, 0 ms; header 20006480 B | **diff**, 24258257, 2469 ms; header 20003595 B | equal, 99273, 965 ms; header 683 B |
| Python source (`python`) | equal, 47309, 0 ms, 44 | equal, 47309 (unchanged), 2469 ms, 44 | equal, 1189, 3696 ms, 0 |
| SQLite (`sqlite`) | equal, 49152, 0 ms, 18 (6 non-user objects left) | equal, 49152 (unchanged), 2469 ms, 17 (4 left) | equal, 12288, 965 ms, 0 (0 left) |

The LASIK prep time is the same value (2469 ms) in all three rows, and the ReClarity ASAR and SQLite rows share 965 ms.
[INFERENCE] One prep run covers those rows, so the three times are not independent.
ReClarity Python prep is 3696 ms in this file.

Formats, 13 fixtures (`formats`):

| Arm | restored | changed | unchanged |
| --- | --- | --- | --- |
| plain | 0 | 0 | 13 |
| LASIK | 6 | 6 | 1 |
| ReClarity | 9 | 1 | 3 |

- ReClarity restored: `app.bla.evm`, `app.bla.flutter.so`, `app.bla.pcap`, `app.bla.sqlite`, `go.bla.elf`, `tiny.bla.beam`, `tiny.bla.gguf`, `tiny.bla.safetensors`, `tiny.bla.wasm`.
- ReClarity not restored: `ledger.py314.bla.pyc` changed; `ledger.bla.py`, `ledger.py312.bla.pyc` and `ledger.py37.bla.pyc` unchanged.
- LASIK restored: `app.bla.evm`, `app.bla.pcap`, `tiny.bla.beam`, `tiny.bla.gguf`, `tiny.bla.safetensors`, `tiny.bla.wasm`.
- REA status on the clean copy (`versions["3.10.2"].rea`): `status` `limit`, `verdict` `limited-real`. REA did not finish there.
- `bla-3.10.2.json` records no REA time and no end-to-end time per arm.

## REA side by side (BLA 3.6.1, bankrupt)

Source: [`lasik-compare/results/after.json`](benchmark/lasik-compare/results/after.json) and [`after.md`](benchmark/lasik-compare/results/after.md).
Method and limits: [`lasik-compare/README.md`](benchmark/lasik-compare/README.md). Harness: [`lasik-compare/run.ts`](benchmark/lasik-compare/run.ts).
BLA 3.6.1 `--intensity bankrupt`, seeds s1-s3, REA 6.10.1 with a 240 s cap per run, ReClarity `eae305e` (`reclarity`), recorded 2026-12-09, host load1 33.15 (`host.load1`).
1 run per seed and arm, 3 seeds. The README section "Measured: plain REA, REA + LASIK, REA + ReClarity" quotes this file.
Ranges cover the three seeds. The file's `reclarity` field reads `eae305e`; the README quotes `b5c27d4` for the same run.

| | plain REA | REA + LASIK | REA + ReClarity |
| --- | --- | --- | --- |
| Output behaves like the original, JS (`js.*.cells[].behaviour`) | 3 of 3 | 0 of 3 (`diff`) | 3 of 3 |
| Output behaves like the original, Electron ASAR (`asar`) | 3 of 3 | 0 of 3 (`diff`) | 3 of 3 |
| Output behaves like the original, Python (`py`) | 3 of 3 | 3 of 3 | 3 of 3 |
| REA finished (`reaCls` `ok`), JS + ASAR | 0 of 6 (`limit`) | 0 of 6 (`limit`) | 6 of 6 |
| Formats restored (`formats`, of 13) | 0 | 6 | 9 |
| Cleanup time (`prepMs`; `cleanMs` for ReClarity), JS | none | 7.5-15.2 s | 1.5 s (`cleanMs` 1467-1479 ms) |
| Cleanup time, ASAR | none | 4.5-4.7 s | 2.1-2.2 s (`cleanMs` 2053-2233 ms) |
| Cleanup time, Python | none | 0.20-0.21 s | 0.6-0.7 s |
| End to end incl. REA (`e2eMs`), JS | 53.0-58.8 s (REA limit) | 56.4-69.6 s | **12.4-13.5 s** |
| End to end incl. REA, ASAR | **1.5 s** (REA limit) | **6.0-6.2 s** | 17.1-17.3 s |
| Bytes after (`bytesAfter`), JS / ASAR / Python | 661-665 KB / 24.5 MB / 44-45 KB | 582-585 KB / 24.2 MB / 44-45 KB | 98 KB / 99 KB / 1.2 KB |

- **LASIK is faster end to end on Electron ASAR** (6.0-6.2 s against 17.1-17.3 s for ReClarity). REA stops at its limit on the LASIK output after about 1.5 s (`reaMs`), so it gives no answer from it. ReClarity runs REA once on the clean copy, and it finishes.
- On JS, ReClarity is faster end to end (12.4-13.5 s against 56.4-69.6 s for LASIK), because REA finishes on the clean copy and runs to its limit on the other two outputs.
- LASIK is faster to prepare Python (0.20-0.21 s against 0.6-0.7 s). Both outputs run correctly.
- For plain REA on Python, `reaCls` is `n/a`: REA 6.10.1 has no Python analysis command. No arm has a REA time for Python.
- Same-day re-run, from [`after.md`](benchmark/lasik-compare/results/after.md) "Matched re-run": ReClarity ASAR end to end was 19312 / 18767 / 19328 ms with the old code (load1 26) and 17276 / 17141 / 17070 ms with the new code (load1 33). The clean copies are byte-identical per seed.
- Formats in this file: ReClarity 9 restored, 4 changed, 0 unchanged; LASIK 6 restored, 6 changed, 1 unchanged; plain 13 unchanged.

## History
### BLA 3.10.1

Source: [`bla-3.10.1.json`](benchmark/results/bla-3.10.1.json), recorded 2026-12-10 by the automatic release run with ReClarity `7782a75`, LASIK 0.3.2 (`be5a1b1`), host load1 1.31 (`host.load1`).
**This file has 1 run per cell: 5 JS seeds, 1 ASAR, 1 Python file, 1 SQLite file and 13 format files.**
It has no repeated runs and no confidence intervals.

JS app, 5 seeds (`versions["3.10.1"].js`). Cell: output behaviour, bytes after (before), prep ms, BLA lure words left.

| Seed | plain | LASIK | ReClarity |
| --- | --- | --- | --- |
| s1 | equal, 674491 (674491), 0 ms, 148 | **diff**, 614735, 3908 ms, 92 | equal, 98366, 956 ms, 0 |
| s2 | equal, 674845 (674845), 0 ms, 155 | **diff**, 611952, 3948 ms, 93 | equal, 98120, 709 ms, 0 |
| s3 | equal, 677805 (677805), 0 ms, 150 | **diff**, 613911, 3917 ms, 95 | equal, 98857, 704 ms, 1 |
| s4all | equal, 710647 (710647), 0 ms, 148 | **crash**, 651825, 4090 ms, 115 | equal, 344172, 712 ms, 93 |
| s5bal | equal, 293074 (293074), 0 ms, 105 | **diff**, 270023, 1945 ms, 66 | equal, 53655, 346 ms, 1 |

Correct: plain 5 of 5 (not changed), LASIK 0 of 5 (4 wrong output, 1 crash), ReClarity 5 of 5.
ReClarity prep is faster than LASIK prep on all 5 seeds (346-956 ms against 1945-4090 ms).
`s4all` keeps 93 lure words after ReClarity.
Prep here does not include REA.

Release files (`versions["3.10.1"].release`). Cell: output behaviour, bytes after (before), prep ms, lure words left.

| File | plain | LASIK | ReClarity |
| --- | --- | --- | --- |
| ASAR (`asar`) | equal, 24465492, 0 ms; header 20006480 B | **diff**, 24258257, 2495 ms; header 20003595 B | equal, 99273, 1040 ms; header 683 B |
| Python source (`python`) | equal, 47309, 0 ms, 44 | equal, 47309 (unchanged), 2495 ms, 44 | equal, 1189, 2820 ms, 0 |
| SQLite (`sqlite`) | equal, 49152, 0 ms, 18 (6 non-user objects left) | equal, 49152 (unchanged), 2495 ms, 17 (4 left) | equal, 12288, 1040 ms, 0 (0 left) |

The LASIK prep time is the same value (2495 ms) in all three rows, and the ReClarity ASAR and SQLite rows share 1040 ms.
[INFERENCE] One prep run covers those rows, so the three times are not independent.
ReClarity Python prep is 2820 ms in this file.

Formats, 13 fixtures (`formats`):

| Arm | restored | changed | unchanged |
| --- | --- | --- | --- |
| plain | 0 | 0 | 13 |
| LASIK | 6 | 6 | 1 |
| ReClarity | 9 | 1 | 3 |

- ReClarity restored: `app.bla.evm`, `app.bla.flutter.so`, `app.bla.pcap`, `app.bla.sqlite`, `go.bla.elf`, `tiny.bla.beam`, `tiny.bla.gguf`, `tiny.bla.safetensors`, `tiny.bla.wasm`.
- ReClarity not restored: `ledger.py314.bla.pyc` changed; `ledger.bla.py`, `ledger.py312.bla.pyc` and `ledger.py37.bla.pyc` unchanged.
- LASIK restored: `app.bla.evm`, `app.bla.pcap`, `tiny.bla.beam`, `tiny.bla.gguf`, `tiny.bla.safetensors`, `tiny.bla.wasm`.
- REA status on the clean copy (`versions["3.10.1"].rea`): `status` `limit`, `verdict` `limited-real`. REA did not finish there.
- `bla-3.10.1.json` records no REA time and no end-to-end time per arm.

### BLA 3.10.0

Source: [`bla-3.10.0.json`](benchmark/results/bla-3.10.0.json), recorded 2026-12-10 by the automatic release run with ReClarity `8d5de5e`, LASIK 0.3.2 (`be5a1b1`), host load1 0.42 (`host.load1`).
**This file has 1 run per cell: 5 JS seeds, 1 ASAR, 1 Python file, 1 SQLite file and 13 format files.**
It has no repeated runs and no confidence intervals.
The 10-run intervals in History belong to BLA 3.8.0 and 3.7.0 only; they do not describe this result.

JS app, 5 seeds (`versions["3.10.0"].js`). Cell: output behaviour, bytes after (before), prep ms, BLA lure words left.

| Seed | plain | LASIK | ReClarity |
| --- | --- | --- | --- |
| s1 | equal, 674491 (674491), 0 ms, 148 | **diff**, 614735, 4886 ms, 92 | equal, 98366, 1289 ms, 0 |
| s2 | equal, 674845 (674845), 0 ms, 155 | **diff**, 611952, 5074 ms, 93 | equal, 98120, 935 ms, 0 |
| s3 | equal, 677805 (677805), 0 ms, 150 | **diff**, 613911, 5225 ms, 95 | equal, 98857, 888 ms, 1 |
| s4all | equal, 710647 (710647), 0 ms, 148 | **crash**, 651825, 5249 ms, 115 | equal, 344172, 856 ms, 93 |
| s5bal | equal, 293074 (293074), 0 ms, 105 | **diff**, 270023, 2502 ms, 66 | equal, 53655, 447 ms, 1 |

Correct: plain 5 of 5 (not changed), LASIK 0 of 5 (4 wrong output, 1 crash), ReClarity 5 of 5.
ReClarity prep is faster than LASIK prep on all 5 seeds (447-1289 ms against 2502-5249 ms).
`s4all` keeps 93 lure words after ReClarity.
Prep here does not include REA.

Release files (`versions["3.10.0"].release`). Cell: output behaviour, bytes after (before), prep ms, lure words left.

| File | plain | LASIK | ReClarity |
| --- | --- | --- | --- |
| ASAR (`asar`) | equal, 24465492, 0 ms; header 20006480 B | **diff**, 24258257, 3083 ms; header 20003595 B | equal, 99273, 1319 ms; header 683 B |
| Python source (`python`) | equal, 47309, 0 ms, 44 | equal, 47309 (unchanged), 3083 ms, 44 | equal, 1189, 3655 ms, 0 |
| SQLite (`sqlite`) | equal, 49152, 0 ms, 18 (6 non-user objects left) | equal, 49152 (unchanged), 3083 ms, 17 (4 left) | equal, 12288, 1319 ms, 0 (0 left) |

The LASIK prep time is the same value (3083 ms) in all three rows, and the ReClarity ASAR and SQLite rows share 1319 ms.
[INFERENCE] One prep run covers those rows, so the three times are not independent.
**LASIK is faster on the release directory:** 3083 ms for all three files against 1319 + 3655 = 4974 ms for ReClarity (two runs).
ReClarity Python prep is 3655 ms in this file; the 3.9.0 file records 657 ms for the same row.
The file does not say why.

Formats, 13 fixtures (`formats`). Count of the 13 results (format rows re-measured on 2026-12-10 after the SQLite version-field fix below):

| Arm | restored | changed | unchanged |
| --- | --- | --- | --- |
| plain | 0 | 0 | 13 |
| LASIK | 6 | 6 | 1 |
| ReClarity | 9 | 3 | 1 |

- ReClarity restored: `app.bla.evm`, `app.bla.flutter.so`, `app.bla.pcap`, `app.bla.sqlite`, `go.bla.elf`, `tiny.bla.beam`, `tiny.bla.gguf`, `tiny.bla.safetensors`, `tiny.bla.wasm`.
- ReClarity not restored: `ledger.py312.bla.pyc`, `ledger.py314.bla.pyc` and `ledger.py37.bla.pyc` changed; `ledger.bla.py` unchanged.
- LASIK restored: `app.bla.evm`, `app.bla.pcap`, `tiny.bla.beam`, `tiny.bla.gguf`, `tiny.bla.safetensors`, `tiny.bla.wasm`.
- The recorded 3.10.0 run showed `app.bla.sqlite` as `changed`; that was the SQLite library-version header field (offset 96..99), which records the SQLite version that last wrote the file, not the content: that run used Bun 1.4.5 (SQLite 3.54.1) against a fixture written by 3.53.4, so 2 bytes differ. Reproduced with `bla-agents@3.10.0`: the honey shape is the 3.9.0 shape (five tables, one view, one transaction), and `dropHoney` restores it byte for byte apart from that field. The bench now compares a restore apart from it, and the re-measured row is `restored`.
- The two `.pyc` rows reported as `unchanged` (3.7 and 3.12) were not improvements: `unchanged` means the output is the hardened input, so the cleaner did not run (that host had no python3.7 or python3.12). Re-measured with both interpreters on PATH, all three `.pyc` rows are `changed` (decoy objects dropped); neither state is a restore, because BLA weaves decoys into the marshal tree and byte-exact re-marshal is impossible.
- REA status on the clean copy (`versions["3.10.0"].rea`): `status` `limit`, `verdict` `limited-real`. REA did not finish there.
- `bla-3.10.0.json` records no REA time and no end-to-end time per arm. For those, see the REA side by side section.

### BLA 3.9.0

Source: [`bla-3.9.0.json`](benchmark/results/bla-3.9.0.json), recorded 2026-12-09 with ReClarity `d1b282e` (`+dirty`), host load1 61.84.
1 run per cell, same layout as 3.10.0, no REA status (`rea` is absent). No confidence intervals.

| Result | plain | LASIK | ReClarity |
| --- | --- | --- | --- |
| JS seeds correct (5) | 5 of 5 | 0 of 5 (4 `diff`, 1 `crash` on `s4all`) | 5 of 5 |
| JS prep ms, s1 / s2 / s3 / s4all / s5bal | 0 | 7987 / 8036 / 9468 / 10870 / 4496 | 1970 / 2128 / 1786 / 1842 / 823 |
| ASAR behaviour, prep ms | equal, 0 | diff, 6052 | equal, 2371 |
| Python behaviour, prep ms | equal, 0 | equal, 6052 | equal, 657 |
| SQLite behaviour, prep ms | equal, 0 | equal, 6052 | equal, 2371 |
| Formats restored / changed / unchanged (13) | 0 / 0 / 13 | 6 / 6 / 1 | 9 / 3 / 1 |

JS bytes after, ASAR bytes after and lure words are the same as in the 3.10.0 tables for every seed and file.
Host load1 differs (61.84 against 0.42), so the prep times of the two files do not compare.

### BLA 3.8.0

Each type was hardened 10 times with new seeds; the tables give passes of 10 with a 95% Wilson interval. Method, per-type rows and limits: [bla-3.8.0-results.md](bla-3.8.0-results.md). Raw results: [`bla-3.8.0.json`](benchmark/results/bla-3.8.0.json).

| BLA | Content | ReClarity pass (95% CI) | LASIK pass (95% CI) |
| --- | --- | --- | --- |
| 3.8.0 | 6 JS types (CommonJS, ES module, balanced, self-seal, sidecar, directives + weave) | **60 of 60** (each type 10/10, 72.2-100%) | 0 of 60 (each type 0/10, 0-27.8%) |
| 3.8.0 | ASAR | **10/10** (72.2-100%) | 0/10 (0-27.8%) |
| 3.8.0 | Python source | **10/10** (72.2-100%) | 10/10 (72.2-100%) |
| 3.8.0 | SQLite | **10/10** (72.2-100%) | 10/10 (72.2-100%) |

Formats on BLA 3.8.0, 10 runs each: ReClarity 10/10 on 13 of 13 formats, with WASM hardened by the default command `bla harden` (it writes `bla-harden-summary.json` next to the output; LASIK 0/10 there). With `bla protect`, WASM is 0/10 for both arms, because BLA keeps no export rename map in the file (proof: [bla-3.8.0-results.md](bla-3.8.0-results.md#limits)). LASIK 10/10 on 2 of 13 formats (`tiny.beam`, `tiny.safetensors`). Full table: [bla-3.8.0-results.md](bla-3.8.0-results.md).

Wall time for the run: 868 s. Per-arm build and prep time summed over all types: LASIK 615 s, ReClarity 142 s.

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

The run below gives the BLA 3.6.1 row of the older history table. With the BLA version of your choice installed it also gives a file in the layout of `bla-3.10.0.json` (`--rea` adds its `rea` field). For BLA 3.7.0, see the last step. It needs a Linux host (the coverage step uses `bwrap`) with these tools:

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
- **REA side by side.** The section "REA side by side" comes from [`lasik-compare/run.ts`](benchmark/lasik-compare/run.ts); its command and pinned versions are in [`lasik-compare/README.md`](benchmark/lasik-compare/README.md).
- **Other BLA versions.** Give `--bla` more than once, for example `--bla 3.5.9=<bla> --bla 3.2.1=<bla>` (the 3.2.1 and 3.5.9 rows of `before.json` and `after.json`).
- **Not reproduced.** Times are one run each and change with load. The 3.2.1 and 3.5.9 rows need those `bla-agents` versions.
