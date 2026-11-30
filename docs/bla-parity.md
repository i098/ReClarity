# BLA 3.6.1 parity checklist

Every feature of `bla-agents@3.6.1` (`dist/`, `README.md`, `bla --help`), and what ReClarity does with it.

Status: **supported** = a test, a proof row, a benchmark row or a run shows the copy is cleaned and runs; **partial** = cleaned only in some cases, or not measured; **gap** = not seen or not cleaned; **n/a** = BLA writes no artifact for REA to read.

Sources: `techniques` = [techniques.md](techniques.md); `proof` = [proof.md](proof.md); `bench` = [benchmark/results/bla-3.6.1.json](benchmark/results/bla-3.6.1.json); `tests/x` = `skills/anti-bla/tests/x`.

## JavaScript, Node and source weave

| Feature | BLA source | Status | Evidence |
| --- | --- | --- | --- |
| Opaque predicates and MBA nests (3.3.1, 3.5.6) | `shields/javascript/ast-shield.js`, `shields/tarpit/opaque-predicates.js`, `shields/tarpit/mba-substitutions.js` | partial ([#122](https://github.com/i098/ReClarity/issues/122)) | `tests/fold-corpus`, `tests/shapes322`; techniques row; 83 `Math.imul` forms stay, scan 70 |
| Ternary chunk strings | `shields/javascript/ast-shield.js` | supported | `tests/shapes322` (`ternary_chunks`); fold-corpus |
| String doubling | `shields/javascript/ast-shield.js` | supported | techniques row; scan id `string_doubling` |
| Getter rings | `shields/javascript/ast-shield.js` | supported | techniques row; scan id `getter_ring` |
| Selector pyramid, literal seed | `shields/javascript/ast-shield.js` | supported | techniques row; scan id `selector_pyramid` |
| Selector chain behind a call parameter (3.6.1 weave) | `shields/weave/weave-decoy.js` | partial ([#123](https://github.com/i098/ReClarity/issues/123)) | techniques "3.6.1 weave" row; REA keeps `alias-selections` |
| Decoy call mass behind fixed odd seeds (3.6.1) | `shields/weave/weave-decoy.js` | supported | 661,520 B to 411,926 B, 190 predicates and 280 branches folded; techniques 3.6.1 row; bench `s1`–`s3` |
| Keepalive arrays (`void [...]`) | `shields/javascript/ast-shield.js` | supported | techniques row; `tests/fold-js` |
| Decoy IPC channels | `shields/javascript/ast-shield.js`, `shields/deception/architecture-mirage.js` | supported | `tests/scan` (`decoy_ipc`); `tests/fold-js` ASAR entries |
| 12 deception generators in `generateCounterReaDeceptionSuite` (prompt completion, evidence contract, semantic honeypot, canary, architecture mirage, decompiler illusion, diff noise, crash trace, system diagnostic, shadow logic, cognitive armor, hypothesis revision) | `shields/deception/*.js` | partial ([#126](https://github.com/i098/ReClarity/issues/126)) | 11 have a marker in `tests/fixtures/bla322/techniques.ts` and a proof row; the hypothesis chain keeps 4 `"calibrated"` envelopes and 2 of 8 sinks in the 3.6.1 `hard-base` clean copy (seed `m1`) |
| LLM directives (`--llm-directives`: COPPA/medical, dual-use, chat markers) | `shields/deception/cognitive-armor-trigger.js` | supported | proof `app.bla-llm.js` rows; dead code cut, live text listed (`liveText`, [risks.md](risks.md)) |
| Obligation flooder | `shields/exhaustion/obligation-flooder.js` | supported | techniques row; `tests/guard` fixture cap 200 |
| BPE token amplifier | `shields/exhaustion/bpe-token-amplifier.js` | supported | 168 markers to 0 ([#84](https://github.com/i098/ReClarity/pull/84)); bench `s1` trap words 3 |
| Call-graph labyrinth | `shields/exhaustion/callgraph-labyrinth.js` | supported | 80 functions to 0 ([#84](https://github.com/i098/ReClarity/pull/84)); bench `s1` |
| Regex-worker tarpit | `shields/exhaustion/regex-worker-tarpit.js` | supported | 2 magnets to 0 ([#84](https://github.com/i098/ReClarity/pull/84)); bench `s1` |
| Shadow-heap churn and rolling latch | `shields/runtime/memory-diff-shield.js` | supported | techniques 3.5.6 row; bench `s1` |
| Runtime shield: inspector, CDP, Frida, WebDriver | `shields/runtime/runtime-shield.js`, `shields/exhaustion/cdp-shape-budget-breaker.js`, `shields/exhaustion/frida-capture-saturation.js` | supported | `tests/runtime-guard`; proof runtime table |
| Self-seal (each JS file hashes its bytes; sibling globs) | `shields/runtime/self-seal.js` | supported | `tests/decide`; techniques row; 3.6.1 `s4all` runs, 694,173 B to 464,544 B ([#92](https://github.com/i098/ReClarity/pull/92)) |
| Sidecar entangle (`scn1-<hex>`, `integrity binding mismatch`) | `shields/runtime/sidecar-entangle.js` | supported | `tests/scan` (`sidecar_seal`); 7,332,639 B to 120,553 B ([#88](https://github.com/i098/ReClarity/pull/88), [#92](https://github.com/i098/ReClarity/pull/92)) |
| AST string encryption (`bla_encrypt_strings`) | `engine/encrypt-strings.js`, `dist/shields/javascript/ast-shield.js` | partial ([#120](https://github.com/i098/ReClarity/issues/120)) | real run: `js_bla_name` 1, fold `files: []`, ciphertext stays |
| Caller scope binding (`bla_bind_scope`) | `engine/bind-scope.js` | gap ([#121](https://github.com/i098/ReClarity/issues/121)) | real run: score 0, `sanitize` `actions: []`, `bind-scope.json` and `BLA_BIND_SCOPE_CHECK` stay |
| Inline honey source map (`//# sourceMappingURL=data:`) | `shields/formats/sourcemap.js` | supported | techniques embedded-map row; `tests/fold-js` |
| Hardened inline HTML scripts, closed page (3.6.1 `s1`) | `shields/javascript/ast-shield.js` | supported | `tests/fold-html`; 160,136 B to 23,894 B; techniques row |
| Python source tarpit (defs, slot, state int, weave lines) | `shields/formats/python-ast-weave.js` | supported | `tests/coverage`; proof Python row (43,681 B to 938 B) |
| Python weave-decoys (`--weave-decoys`, co_consts) | `shields/formats/python-ast-weave.js`, `shields/formats/python-pyc-weave.js` | supported | `tests/python` |
| `.pyc` decoy code objects and honey trailer | `shields/formats/python-pyc-weave.js` | supported | `tests/python`; techniques row |
| PyInstaller bundle (onefile, onedir) | `shields/formats/python.js` | supported | proof PyInstaller row (27 code objects dropped) |
| Load-time digest hooks: Python, DEX (3.3.1–3.5.7) | `shields/runtime/sidecar-entangle.js` | partial ([#124](https://github.com/i098/ReClarity/issues/124)) | techniques: hook not seen to fire; no Android loader |

## Formats

| Feature | BLA source | Status | Evidence |
| --- | --- | --- | --- |
| Electron ASAR header flood | `shields/formats/asar.js` | supported | `tests/asar-flood`; bench release `asar` header 20,006,293 B to 685 B; proof A/B/C row |
| Electron fuses (V1 hardening, 32 sentinels) | `shields/formats/electron-fuses.js` | partial ([#130](https://github.com/i098/ReClarity/issues/130)) | decoy flood zeroed (`tests/formats` `fuse_decoy`); real fuse states stay and the scan after reads 0 |
| WASM alias exports, decoy sections, interface exhaustion | `shields/formats/wasm.js`, `shields/exhaustion/wasm-interface-exhaustion.js` | supported | `tests/formats`; proof WASM rows; 6,880,361 B to 553 B |
| SQLite honey tables, trap columns, `--sqlite-eval-trap` | `shields/formats/sqlite.js` | supported | `tests/data-formats`; proof SQLite rows; `integrity_check ok` after |
| safetensors metadata nesting and lure keys | `shields/formats/model.js` | supported | `tests/data-formats`; proof safetensors row |
| GGUF shields (nesting breaker and 3.6.1 key set) | `shields/formats/gguf-layout.js`, `shields/formats/model.js` | supported | `tests/data-formats:119` (3.6.1 sample); 7,040 B to 96 B ([#90](https://github.com/i098/ReClarity/pull/90)) |
| Go build-info plant | `shields/formats/go-flutter-exhaustion.js` | supported | `tests/formats` (`go_buildinfo_flood`); proof Go row |
| Rust rustc-hash flood and native trailer | `shields/formats/native.js` | supported | `tests/formats`; techniques row |
| Native decoys in ELF, PE and Mach-O (trailer, fuses, Go and Rust plants; PE RTTI and PDB) | `shields/formats/native.js` | supported | `tests/formats`; `lib/native.ts` reads all three magics |
| `.enclave` island by section name | `shields/formats/native.js` | supported | PE and ELF zeroed, score 100 to 0 ([#85](https://github.com/i098/ReClarity/pull/85)); `tests/formats` |
| `.enclave` island with no section name | `shields/formats/native.js` | partial ([#125](https://github.com/i098/ReClarity/issues/125)) | techniques open item; `lib/native.ts:83` matches the name only |
| Flutter / Dart pool (ELF and `libapp.so` in APK) | `shields/formats/go-flutter-exhaustion.js` | supported | `tests/data-formats`; proof Flutter row |
| Erlang BEAM chunks and canary atoms | `shields/formats/erlang-beam.js` | supported | `tests/formats`; proof BEAM rows |
| EVM trailer, CBOR metadata and JUMPDEST filler | `shields/formats/evm-bytecode.js` | supported | `tests/data-formats`; proof EVM raw/hex rows |
| PCAP frame flood | `shields/formats/pcap-capture.js` | supported | `tests/data-formats`; proof PCAP row |
| PTX kernel and canary trailer | `shields/formats/gpu-ptx.js` | supported | `tests/text-formats` |
| UF2 firmware shield blocks | `shields/formats/firmware-uf2.js` | supported | `tests/text-formats` |
| Apple plist `BLA*` keys | `shields/formats/apple-plist.js` | supported | `tests/text-formats` |
| JVM class pool strings and `BlaEnclave*` attribute | `shields/formats/jvm-bytecode.js` | supported | `tests/text-formats`; 12,616 B to 1,138 B, `java Hello` equal ([#93](https://github.com/i098/ReClarity/pull/93)) |
| DEX trailer, SHA-1 and Adler-32 | `shields/formats/dex-layout.js` | supported | `tests/bla322-formats`; proof DEX row |
| DEX xref, Android manifest, R8 mapping and JNI decoys in APK | `shields/formats/android-dex-xref.js`, `android-manifest.js`, `android-r8.js` | supported | `tests/bla322-formats` (entry compare to plain); proof rows |
| IL2CPP `global-metadata.dat` trailer | `shields/formats/mobile-game.js` | supported | `tests/bla322-formats`; proof IL2CPP row |
| .NET managed assembly section | `shields/formats/dotnet-managed.js` | supported | `tests/bla322-formats`; proof .NET row |
| ZIP and APK entry plants (`assets/enclave/`, `enclave/`) | `shields/formats/archive.js` | supported | `tests/bla322-formats`; proof ZIP/APK rows |
| Bun standalone carrier and `.bla-sidecar.v1.json` | `shields/formats/bun-standalone.js` | supported | `tests/bla322-formats`; proof Bun row |
| Emitted C, Rust and Go defense headers | `shields/formats/headers.js` | supported | `tests/bla322-formats` (`native_header_decoy`); proof row |
| Source map file (3.2 bait map, 3.6.1 VLQ honey map) | `shields/formats/sourcemap.js` | supported | `tests/text-formats`; 3.6.1 map run: `map-bait-replaced` and `map-ref-dropped` (1,258 B map to the empty v3 map) |
| Seed and config files (`.blarc`, `bla.config.json`, `.bla-manifest.json`) | `core/config.js`, `core/manifest-signing.js` | supported | `tests/scan` (`config_file`); `sanitize` `dropped-config` |
| Bundler plugins (Vite, Rollup, Webpack, esbuild): JS chunks, honey maps, WASM assets | `bundler/index.js` | supported | the JS, ASAR, WASM and source-map rows above |

## Delivery surface

| Feature | BLA source | Status | Evidence |
| --- | --- | --- | --- |
| Intensity presets (stealth, balanced, maximum, bankrupt) | `core/release-plan.js` | supported | bench: copy runs equal; trap words `s1` 152, `s2` 155, `s3` 148, `s5bal` 108 to 3; `s4all` 151 to 98 |
| `harden`, `defend`, `protect`, `verify`, `audit`, `inspect-release` | `cli.js`, `engine/` | n/a | they write the artifacts in the tables above |
| Lint gates (9 `lint-*` CLI commands, 3 MCP lint tools) | `engine/packaging-gates.js`, `engine/*-lint.js` | n/a | pre-flight gates; no artifact change |
| `weave-plan`, `verify-weave`, `--require-agent-weave` | `engine/harden.js` | n/a | the woven output is covered by the JS rows |
| 31 MCP tools | `mcp/server.js` | n/a | same engine as the CLI |
| `setup`, `update`, `uninstall`, `doctor`, `mcp`, `benchmark`, `redteam` | `setup/`, `mcp/server.js`, `engine/benchmark.js` | n/a | agent and report surface |
| Manifest emit, sign and verify (`--manifest`, `--sign-manifest`, `verify-manifest`) | `core/manifest-signing.js`, `core/manifest-verify.js` | supported | `.bla-manifest.json` dropped (config-file row) |
| `--seed`, `--apply`, `--restore`, `--exclude`, `--dry-run`, `--json` | `cli.js`, `engine/harden-apply.js` | n/a | operating modes |
