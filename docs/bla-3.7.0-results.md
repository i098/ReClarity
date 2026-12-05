# BLA 3.7.0: repeated runs with 95% intervals

Each content type that BLA 3.7.0 hardens in this test was hardened 10 times, each time with a new seed. Each hardened build went through LASIK 0.3.2 (`be5a1b1`) and through ReClarity (`d2313b7`). Raw results: [`benchmark/results/bla-3.7.0.json`](benchmark/results/bla-3.7.0.json) (summary and one row per run, type and arm).

## Method

- **Seeds.** Run `i` uses the seed `r<i>x<base36 of i × 2654435761>`. The same seed hardens every type in that run.
- **JS app** (`benchmark/fixtures/app`, `bla harden . --seed <s>` plus the flags in the table). A run passes when `fixtures/check.cjs` on the prepared copy prints the same output as on the unhardened app. `js-esm` is the same app as an ES module: `export {…}` in `src/lib.js` and `src/package.json` with `"type": "module"`.
- **Release** (`benchmark/fixtures/release`, `bla harden . --seed <s>`): ASAR, Python source and SQLite. A run passes when the oracle output is the same as on the unhardened file (`check.cjs` on the ASAR sources, `check_py.py`, the SQLite view `v`). ReClarity cleans the Python file with coverage.
- **Formats** (13 small unhardened files in `skills/anti-bla/tests/fixtures`, `bla protect <f> --seed <s> --intensity bankrupt`). A run passes only when the output is the unhardened file **byte for byte**. "Changed" means the tool removed bytes but did not give the original back.
- **Interval.** 95% Wilson score interval, $z = 1.96$:

$$\frac{\hat p + \frac{z^2}{2n} \pm z\sqrt{\frac{\hat p(1-\hat p)}{n} + \frac{z^2}{4n^2}}}{1 + \frac{z^2}{n}}, \quad \hat p = \frac{k}{n}$$

With $n = 10$, 10 of 10 gives [72.2%, 100%] and 0 of 10 gives [0%, 27.8%].

## Results

| Type | BLA flags | ReClarity pass (95% CI) | LASIK pass (95% CI) | LASIK failure |
| --- | --- | --- | --- | --- |
| JS CommonJS | (bankrupt default) | 10/10 (72.2–100%) | 0/10 (0–27.8%) | wrong output |
| JS ES module | (bankrupt default) | 10/10 (72.2–100%) | 0/10 (0–27.8%) | wrong output |
| JS balanced | `--intensity balanced` | 10/10 (72.2–100%) | 0/10 (0–27.8%) | wrong output |
| JS self-seal | `--self-seal` | 10/10 (72.2–100%) | 0/10 (0–27.8%) | crash |
| JS sidecar | `--sidecar-entangle` | 10/10 (72.2–100%) | 0/10 (0–27.8%) | wrong output |
| JS directives + weave | `--llm-directives --weave-decoys` | 10/10 (72.2–100%) | 0/10 (0–27.8%) | wrong output |
| ASAR | release | 10/10 (72.2–100%) | 0/10 (0–27.8%) | wrong output |
| Python source | release | 10/10 (72.2–100%) | 10/10 (72.2–100%) | |
| SQLite | release | 10/10 (72.2–100%) | 10/10 (72.2–100%) | |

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

## What changed for 3.7.0

The WASM `bla harden` row was measured on 2026-12-05 with ReClarity `48296ff`: the two WASM rows of [`bench-repeat.ts`](benchmark/bench-repeat.ts) were run alone, 10 seeds, BLA 3.7.0; it is not in `bla-3.7.0.json`. BLA 3.7.0 writes `bla-harden-summary.json` too, so the export names and their order come back. With `bla protect` (the other WASM row, as recorded) the 2 export names stay `ops_*`: BLA keeps no map ([proof](bla-3.8.0-results.md#limits)).

From the 3.6.1 and 3.7.0 `dist` folders: 3.7.0 adds seed-derived text where 3.6.1 had fixed text.

- **Attestation banner** (`shields/deception/comment-scramble.js`): the Python tarpit banner comes from a pool of 8 phrases, for example `# attested transition boundary`. `pytarpit.ts` now drops all of them. Without this, the cleaned release `engine.py` kept the banner (1262 B against 1231 B).
- **Honey source map** (`shields/formats/honey-sourcemap-shape.js`): the source root and the source paths come from a pool, for example `tee://tee-runtime/` and `src/secure/pcr0-quote-verifier-<hex>.ts`. `textfmt.ts` now knows those names.
- **Decrypt stub** (`engine/string-decoder-stub.js`): seed-derived constants and two code shapes. The fold does not key on the stub, so nothing changed here.

## Limits

- WASM export names with `bla protect`: BLA renames them and keeps no map, so no tool can give the names back. The code section is restored exactly; the output differs from the unhardened file only in the export names. With `bla harden`, the map is in `bla-harden-summary.json` and ReClarity restores the module byte for byte (10/10, measured 2026-12-05 with ReClarity `48296ff`; LASIK 0/10).
- SQLite header offset 96 (the writer version) is part of the byte-for-byte check. A hardened file that differs there counts as `changed`.
- REA was not run in this test, so the table gives no REA status.
- One host (load 54.4 at the start), one fixture app, one release. "Pass" means the oracle output, not an agent's answer.

## Reproduce

Install the tools as in [measured-comparison.md](measured-comparison.md#reproduce), with `bla-agents@3.7.0`, then:

```bash
bun docs/benchmark/bench-repeat.ts --bla 3.7.0=$(command -v bla) --lasik /tmp/tools/lasik/dist/cli.js \
  --work /tmp/rep --runs 10 --out /tmp/bla-3.7.0.json
```

It deletes each build after its checks.
