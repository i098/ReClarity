# Architecture

![ReClarity flow: REA runs once on the original, decide.ts judges the result with key 1 (the REA record shows a limit) and key 2 (a clean copy lost bytes or entries and behaves like the original), and only a hardened verdict runs REA again, on the clean copy](architecture.svg)

Source: [architecture.mmd](architecture.mmd). Re-render with `ondine docs/architecture.mmd`.

Three entry points judge a REA result with `decide.ts`: the `rea` shim (`bin/rea`), the MCP proxy (`scripts/mcp-proxy.ts`) and the wrapper (`scripts/run.ts --rea`). Size alone, a scan score, or a hook never gives `hardened`. [usage.md](usage.md#verdicts-of-runts) defines the four verdicts (`clear`, `limited-real`, `hardened`, `sealed`) in "Verdicts of `run.ts`".

| Step | Tool | Writes |
| --- | --- | --- |
| Shim | `bin/rea` | Temp folder only, removed at exit. The caller gets the stdout and the exit code of REA, and at most one `[reclarity]` line on stderr |
| MCP proxy | `scripts/mcp-proxy.ts` | Temp folder only, removed at exit. The client gets one answer, and at most one `[reclarity]` line on stderr |
| Limit record | `scripts/rea-record.ts` | Reads only. The limit of REA in its own record, read by path (JSON form and toon form) |
| Decision | `scripts/decide.ts` | In the work folder: `a-san` (sanitized), `a-clean` (folded), `a-quarantine` with its `.quarantine.json`. They stay only for `hardened`, or for a `sealed` read view |
| Scan | `scripts/scan.ts` | JSON report; reads only. `run.ts` adds it to the run report. It decides nothing |
| Sanitize | `scripts/sanitize.ts` | clean copy (ASAR, fuses, config files, SQLite, models, PCAP, EVM, Flutter, WASM, BEAM, Go, Rust) |
| Fold | `scripts/fold-js.ts` | copy with folded predicates and pruned dead code |
| Coverage | `scripts/coverage.ts` | JSON live set; optional copy plus `<copy>.quarantine.json` beside it. `decide.ts` runs it with `run.ts --coverage` only |
| Runtime guard | `scripts/runtime-guard.ts` | JSON report only: what differs with and without inspector signals; nothing is written to the target |
| Guard | `scripts/guard.ts` | `ledger.json`: tokens, start time, SHA-256 of each input given to REA |
| Wrapper | `scripts/run.ts` | work folder with the copies of `decide.ts`, `rea-1.stdout`, `rea-2.stdout`, `ledger.json`; JSON run report. Its verdict is `capped` when a cap stops the run, and `rea-failed` when REA fails with no limit or the ledger tried these bytes |
| Install | `scripts/install.ts` | the `rea` shim on `PATH`, the wrapped MCP launchers, `~/.config/reclarity/install.json` |
| Bench | `scripts/bench.ts` | A/B/C arms on one app; JSON bench report |

`scripts/lib/` holds the parts the tools share: `asar.ts` (read and write the Chromium pickle header), `fuses.ts` (fuse wire), `js.ts` (parse, seed discovery, tiny evaluator), `prune.ts` (reachability), `formats.ts` (which cleaner a file gets), `sqlite.ts`, `model.ts`, `pcap.ts`, `evm.ts`, `dart.ts` and `pybox.ts` (Python in bwrap: the coverage.py run, the `.pyc` cleaner and the PyInstaller extractor), `pyfacts.py` (parse-only facts about `.py` files), `pytarpit.ts` (BLA's Python tarpit shapes and the liveness rule), `pycclean.py` (drops decoy code objects from a `.pyc`), `zip.ts` (data formats and APK), `path-guard.ts` (the one path rule: which places a path reaches through links; `sanitize.ts`, `untrusted-repo-read/isolate.ts` and the `setup-clarity` hooks use it), `guard-markers.ts` (text shapes of BLA's runtime guards), `guard-preload.cjs` (loaded inside the sandbox by `runtime-guard.ts`: probe signals, stand-in `electron`, event log).

## How `decide.ts` judges a result

1. **REA runs once on the original.** `reaLimit` reads the record of REA by path (`rea-record.ts`): status `limited` or `not-examined` (REA exited 0), or a refusal with the setting that REA needs. A capacity error in the error text of REA counts too. No limit gives `clear`, with no clean copy.
2. **Key 2 needs a sandbox and a JS entry.** When key 2 cannot be proven, the verdict is `limited-real` and there is no clean copy: the target is an ASAR the flood rule cannot place (fewer than 100 entries to drop, or a flood of 100 entries or more with no sign that BLA wrote it: no entry with a decoy name `enclave`/`attestation` and none with a shield tag, `scan.ts` `blaWroteAsar`), the host has no bwrap, node runs no JS entry of the target, or the original does not run in the sandbox.
3. **Clean a copy, then compare two runs.** `cleanCopy` sanitizes and folds the copy; with `run.ts --coverage` it also runs coverage and quarantines decoy suspects. The original and the copy run in the sandbox (`runAlone` in `runtime-guard.ts`).
4. **Key 2 is on when both hold.** The copy lost files or bytes, and it behaves like the original: same stdout, stderr, exit status, files written, child processes, network connects and IPC calls. The verdict is `hardened`.
5. **A sealed build checks its own bytes.** A copy with one added newline at the end of each JS file runs differently, or the fold reports a seal. The fold cuts the seal checks in the copy, and the run of steps 3 and 4 decides: a copy that runs equal gives `hardened`. A copy that fails the run, or a seal check in a shape that the cut does not reach, gives `sealed`: that copy is a read view that does not run (`readView`), and REA does not run again. When the fold removed nothing, REA reads the original.
6. **Only `hardened` runs REA again**, on the clean copy. `run.ts` names each limit that stays on the copy, or says that none stays. The MCP proxy makes the second call only when the copy needs no REA setting.
