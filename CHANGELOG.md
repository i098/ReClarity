# Changelog

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and uses [Semantic Versioning](https://semver.org).

## [Unreleased]

- BLA 3.15.0 measured (`docs/benchmark/results/bla-3.15.0.json`); the patch version was bumped.

- BLA 3.14.0 measured (`docs/benchmark/results/bla-3.14.0.json`); the patch version was bumped.

- `bla-newest.yml` closes the issues and PRs of older BLA versions, and deletes their `auto/bla-*` branches, after it opens the ones for a new version (`docs/benchmark/close-superseded.ts`). Each gets a comment that names the newer item. An item a person opened, commented on or pushed to stays open. Before, every version left one more issue and PR open.

- `sanitize.ts`, `untrusted-repo-read/isolate.ts` and the `setup-clarity` hooks now take their path rule from one file, `anti-bla/scripts/lib/path-guard.ts`. The hooks follow links one at a time, as the system does, so a write through a chain of links into a target is blocked as the output checks already refuse it. The hook installer copies `path-guard.ts` beside the hooks and stops when it cannot find the anti-bla skill. A new bounded test tries every chain of up to 3 links between the target, the home folder and a third folder against both checks.

- `sanitize.ts` and `untrusted-repo-read/isolate.ts` now refuse an output folder that contains the home folder, even through a link or bind mount. This prevents a matching folder in the target from putting files into home. A folder inside home is still a valid output.

- `untrusted-repo-read/isolate.ts`: the home folder is refused as the output folder by any name of it, such as a bind mount, or other capital letters on a case-insensitive volume for a home folder that is not there yet. The script makes the output folder, compares it with the home folder by device and inode, and removes the folders it made before it goes on, so a refused run or a run the cap stops still writes nothing; none is removed once a name on the way has become a link. A home folder that cannot be read stops the run. Before, the check compared the two paths as text, and such a second name of the home folder took a loose `view` folder and `isolation.json`. When the home folder holds the repository, the run now stops with the message that the output must be outside the repository; an output that is a link to a home folder not there yet stops with the system's error, as an output link to any missing folder does.

- `sanitize.ts`: the home folder is refused as the output folder, also when the output is a link or a chain of links to it, another name of it such as a bind mount, or a home folder that is not there yet. Before, a target outside the home folder was copied straight into it, so a file in the target such as `.bashrc` or `.ssh/authorized_keys` overwrote the user's file of the same name. A folder inside the home folder is still a valid output.

- `coverage.ts`, `runtime-guard.ts` and the Python coverage sandbox: target code can start `/bin/sh`, for example through `execSync` or `os.system`, on a Nix host, as on other Linux hosts. The sandbox mounts the store paths the host's shell needs, read-only, and no other part of the store; where `/bin` is a folder of its own, as on NixOS, it mounts that folder too. Before, the shell was missing, so coverage and the runtime guard missed what a target did after it started a child process.

- `coverage.ts` and `runtime-guard.ts`: a `node` from a Nix store runs in the sandbox, with the store paths it needs at run time mounted read-only and no other part of the store. Before, bwrap could not start it, so coverage, the runtime guard and key 2 failed on Nix hosts. When `nix-store` cannot answer, the sandbox mounts at most the interpreter's own store path, for `python3` too; before, an interpreter at the top of a store path took the whole store.
- Tests: the coverage.py tarpit tests pass on a host whose `python3` is only in `/usr/local/bin`.

- `sanitize.ts` and `untrusted-repo-read/isolate.ts`: an output folder is refused also when a chain of links passes through the target on the way to it, such as a link outside the target that leads to a link inside it, which leads out again. The target is known by its device and inode, so another case of its name on a case-insensitive volume counts too, and a link that cannot be read stops the check. Before, the check resolved each folder in one step and never saw the link inside the target, so the target chose where the copy or the view was written.

- `setup-clarity` guard: a shell command that writes into or runs a target is blocked also when it names the target by the project's other path, the real one or one through a symlink, and when the path is quoted and holds a space. Before, the guard found a target only by its plain name and by the absolute path the installer wrote.

- `untrusted-repo-read/isolate.ts`: `/`, the home folder and an output reached through the repository are refused as the output folder, also by a link to them. Before, a link in the repository that led out of it let the view be written where that link led, and `/` or the home folder took a loose `view` folder and `isolation.json`.

- BLA 3.10.11 measured (`docs/benchmark/results/bla-3.10.11.json`); the patch version was bumped.

- `sanitize.ts`: an output folder inside the target is refused also when one of the two paths goes through a symlink (on macOS, `/tmp` and `/var` are links), and so are `/` and a path that leaves the target again by a link in it. Before, the copy went into the target and repeated until the path was too long, or replaced files where that link led.
- `setup-clarity` hooks: the target check compares real paths too, so the git pre-commit and the guard's check of file tools also block a write into a target when the project, a folder in it or the target itself is reached through a symlink.
- Tests: `bun test` passes on macOS, in a checkout path with a space, and on a host that has REA in bun's global folder.

- CI: added a `guards` job running `fallow audit` (3.58.0, new faults only with `.fallowrc.json`), `ratchet check --ci` (0.3.0 with 7 starting rules in `.ratchet/checks.yaml`), `sentrux gate .` (0.5.7 against `.sentrux/baseline.json`), and a warn-only `fallow mutation` step, plus a weekly `github-actions` Dependabot entry.

- BLA 3.10.3 measured (`docs/benchmark/results/bla-3.10.3.json`); the patch version was bumped.

- BLA 3.10.2 measured (`docs/benchmark/results/bla-3.10.2.json`); the patch version was bumped.

- BLA 3.10.1 measured (`docs/benchmark/results/bla-3.10.1.json`); ReClarity restored
  every format it restored for 3.8.0, and the patch version was bumped.

- BLA 3.10.0 formats: `compare.ts` flags a format that was `restored` in the recorded result and is not `restored` now; rows that stay failed (`changed` -> `unchanged`, e.g. the `.pyc` rows) are not regressions. The bench ignores the SQLite library-version header field (offset 96..99) when comparing a restore, as `restore-sqlite.test.ts` does: the recorded 3.10.0 SQLite `changed` row was that field (Bun 1.4.5 / SQLite 3.54.1 against a 3.53.4 fixture), not a restore loss. Re-measured, `app.bla.sqlite` is `restored`.
- BLA 3.10.0 SQLite honey has the same shape as 3.9.0 (five tables, one view, one transaction): the existing 3.9.0 restore test covers it, and the byte compare now ignores the SQLite library-version field (`sameFormatBytes`) with unit tests; the patch version was bumped.

- BLA 3.10.0 measured (`docs/benchmark/results/bla-3.10.0.json`); ReClarity restored
  every format it restored for 3.8.0, and the patch version was bumped.

- BLA 3.9.0 measured and recorded (`docs/benchmark/results/bla-3.9.0.json`): ReClarity
  restores 13 of 13 formats as for 3.8.0 (JS seeds, ASAR, Python, SQLite, WASM), with
  `bla protect` WASM still 0/10; the patch version was bumped; refs #192.
- BLA 3.9.0 SQLite: the decoration is written in one transaction, so the change counter grew
  by 1 instead of by objects plus rows; `dropHoney` now detects that and restores the header
  byte for byte (`scripts/lib/sqlite.ts`); refs #192.
- Automation: `bla-check.yml` polls npm and the GitHub releases API every 15 minutes, exits
  when the newest version already has a recorded result, and otherwise dispatches
  `bla-newest.yml` (also reachable via `repository_dispatch` `bla-release`), which runs the
  benchmark, records the result, bumps the patch version, and opens an issue and a PR;
  refs #192.

## [0.2.0] - 2026-12-08
ReClarity covers BLA 3.7.0 in full: 12 of 13 formats restored 10/10 (13 of 13 with `bla harden` WASM, measured), and BLA 3.8.0 at 13 of 13 with the default `bla harden`; `bla protect` WASM stays 0/10.

### Changed
- README Install and Run: four numbered steps (prerequisites, add the skill, run the install script, run `rea`) with one sentence each; the shim detail stays in `docs/install.md`; refs #186.
- Weekly `bla-newest.yml` installs `rea-agents@7.0.0` (was 6.10.1), and `compare.ts` skips recorded results without per-seed cells (`bla-3.7.0.json` from `bench-repeat.ts` crashed it on `versions`); refs #176.
- `@toon-format/toon` 2.3.1 -> 4.4.0 (dev; REA 7.0.0 ships 4.4.0): `rea-record.ts` reads a toon 4 table of nested objects (header `{a,b{c,d}}`) and trims only spaces, as toon does, so a limit in such a table or a value of U+2028 is no longer lost; the differential test text pool has no lone surrogate (`\ud800`), which toon 4 refuses and REA output never holds; refs #174, #171.
- REA 7.0.0 support: `rea-record.ts` reads the compact summary that REA 7.0.0 writes for a result over its agent budget (examination counts and `application.limits`, also as a toon table; CLI and MCP) and its refusal (`code: partial`, `details.truncated: true`), and `mcp-proxy.ts` judges the first text part of a result, not the added `delivery` part; before, each gave no limit, so REA 7.0.0 on a hardened build got `clear`, refs #172.
- BLA 3.7.0 numbers re-measured on `main` after #168: ReClarity restores the Python source format 10/10, so 12 of 13 formats (not WASM export names); refs #169.
- BLA 3.7.0 numbers re-measured on `main` after the restore fixes (10 runs, `bla-3.7.0.json`): ReClarity restores 12 of 13 formats (not WASM export names); the README no longer holds the LASIK comparison, it lives in `docs/measured-comparison.md`, refs #165.
- BLA 3.7.0 format table: one row per format, one result per cell, and a `Pass means` column (README, `bla-3.7.0-results.md`, `measured-comparison.md`), refs #151.
- BLA 3.8.0 measured, 10 seeds per type (`docs/benchmark/results/bla-3.8.0.json`, `docs/bla-3.8.0-results.md`): ReClarity 10/10 on every JS type (60/60), ASAR, Python, SQLite and 12 of 13 formats; `tiny.wasm` was the only 0/10 (LASIK 0/10 too); LASIK 0.3.2 `be5a1b1`; `bench-repeat.ts` records per-arm wall time; refs #178.
- BLA 3.8.0 re-measured on `main` after #182 (`bla-3.8.0.json`): WASM hardened with the default `bla harden` is 10/10 for ReClarity (LASIK 0/10), so ReClarity restores 13 of 13 formats; with `bla protect` it stays 0/10. BLA 3.7.0 `bla harden` WASM also 10/10 (measured, not in `bla-3.7.0.json`); the 42 non-WASM cells (21 types, two arms) equal the earlier run; refs #183.

### Fixed
- BLA 3.8.0: the seal digest folded to 0 in read views; the fold and the seal cut now use one zero-test predicate (`scripts/lib/js.ts`, `scripts/lib/seal.ts`); refs #178.
- BLA 3.8.0: `bankrupt` EVM is padded with `0x00`; the EVM cleaner strips both fillers (`scripts/lib/evm.ts`); refs #178.
- BLA 3.8.0: Python woven decoder calls in customer code are inlined before the preamble cut, so `ledger.py` is restored byte for byte (`scripts/lib/pyweave.ts`); refs #178.
- WASM: ReClarity drops the BLA 3.8 custom sections that carry seeded names (`pkg.manifest.<h4>`, `vendor.attest.<h4>.<n>`, `telemetry.lease.<h4>`, `runtime.diag.<h4>`, `symbol.index.<h4>`, `abi.descriptor.<h4>`; the payload must match), and restores the export names and their order from the `bla-harden-summary.json` that `bla harden` leaves next to the output. `tiny.wasm` from `bla harden` is restored byte for byte, 10/10 (BLA 3.8.0). From `bla protect` it stays 0/10: BLA keeps no map, and two originals that differ only in export names give the same hardened file. The sanitize report names what stays changed. `bench-repeat.ts` has a row for `bla harden`. Refs #181.

## [0.1.1] - 2026-11-30
### Fixed (npm package holds every skill file, refs #149)
- `package.json` `files` lists the `skills` folder without tests, fixtures and `node_modules`, so npm packs `scripts/lib`, `bin/rea`, the hooks and the references (70 files; 0.1.0 had 16).

## [0.1.0] - 2026-11-30
### Added (first release on GitHub and npm, refs #145)
- The package `reclarity` is on npm. It holds the three skills and their scripts, without tests or fixtures; `bunx reclarity` runs `install.ts`.
### Changed (measured comparison shows BLA 3.7.0, refs #146)
- `docs/measured-comparison.md`: BLA 3.7.0 rows with 95% intervals at the top, older versions kept as history, Reproduce gives the 3.7.0 commands.
### Added (BLA 3.7.0 support and a 10-seed benchmark per type, refs #129)
- `pytarpit.ts` drops the 3.7.0 seed-pool attestation banner and `textfmt.ts` knows the 3.7.0 honey map names; `docs/benchmark/bench-repeat.ts` gives each type a pass rate with a 95% interval ([docs/bla-3.7.0-results.md](docs/bla-3.7.0-results.md)).
### Changed (README drops the redundant Reproduce section, refs #134)
- README translations: removed the `Reproduce` section; the steps stay in `docs/measured-comparison.md#reproduce`.
### Changed (chart drops "newest BLA checked", refs #137)
- `docs/lasik-vs-reclarity.svg` title line reads "ReClarity and LASIK on BLA 3.6.1".
### Added (README in the six UN languages, refs #128)
- README: translations in Arabic, Chinese, French, Russian and Spanish (`README.ar.md`, `README.zh.md`, `README.fr.md`, `README.ru.md`, `README.es.md`) and a language line under the badges.
### Fixed (install makes ReClarity start by default when REA runs, refs #116)
- `install.ts` adds one marked `PATH` line to the shell profiles that exist (`.bashrc` and `.profile` when none) when the shim folder is not before REA on `PATH`, so a new shell runs the shim first and the install exits 0; `--remove` deletes that line.
### Added (BLA 3.6.1 parity checklist, refs #117)
- `docs/bla-parity.md` lists every BLA 3.6.1 shield, format and delivery feature with its ReClarity status and evidence; the eight partials and gaps link their issues.
### Changed (README badges use one flat-square palette, refs #115)
- README: the "Featured in Awesome REA" and "license MIT" badges use the `flat-square` style and one palette (indigo `#4f46e5`, slate `#475569`) with no yellow, so they read in GitHub light and dark mode.
### Changed (README install is two commands, shorter README, benchmark reproduce steps, refs #113)
- README: install is `npx skills add ... -a universal -y` and `bun .agents/skills/anti-bla/scripts/install.ts`; `install.ts` now runs `bun install` in the skill folder when `acorn` is missing. The agent table and hooks moved to `docs/install.md`, the LASIK and hooks text was cut, and `docs/measured-comparison.md#reproduce` lists the steps to rerun the benchmark. The `untrusted-repo-read` description is quoted, so `npx skills add` no longer prints a YAML parse warning.
### Documented (README: the de-obfuscation list says each fact once, refs #111)
- The "BLA de-obfuscation: what it does" list in the README states each fact once, in fewer words, and keeps the score rule, the unchanged original, the evidence rule, the two keys, the run budget and the data rule.
### Fixed (a plain flood makes no copy, and a sealed copy that runs is hardened, refs #102, refs #103)
- `decide.ts`, `sanitize.ts`: size and entry count alone make no clean copy. An ASAR with a flood of 100 entries or more gets one only when `scan.ts` `blaWroteAsar` finds that BLA wrote it: an entry with a decoy name (`enclave`, `attestation`) or an entry with a shield tag. Before, a plain ASAR with 100,000 files under `data/` and a header over 16 MiB lost those files and gave `hardened`. Now each limit kind of REA gives `limited-real`, REA reads the original once, a refusal at the header gate still names `REA_ASAR_MAX_HEADER_BYTES`, and `sanitize.ts <target> <copy>` copies the same plain archive unchanged.
- `fold-js.ts`, `decide.ts`: a run decides for a sealed build, not the seal text. `foldPath()` reports `readView: true` only for a copy folded with `cutSeal` off, and `decide.ts` no longer gives `sealed` because the text of a seal check stays in the copy. A self-sealed BLA 3.6.1 build gives `hardened` when its copy runs with the same output as the original (before: `sealed`). A copy that fails the proof stays a read view with the verdict `sealed`.

### Documented (benchmark numbers of the newest run, refs #106)
- `docs/benchmark/results/bla-3.6.1.json` holds the newest run of the weekly job, on `main` at `d46c05f` ([run 46242815411](https://github.com/i098/ReClarity/actions/runs/46242815411)). ReClarity: 5 of 5 JS seeds correct (the copy of the self-sealed seed `s4all` runs: 694173 B to 464544 B), 3 of 3 release files correct, release ASAR header 685 B. LASIK: 0 of 5 and 2 of 3. REA 6.10.1 on the hardened `s1` build: verdict `limited-real`, status `limit`. The README picture and `docs/measured-comparison.md` quote these numbers.

### Changed (harness agnostic install, refs #107)
- The README install names the agent as a variable, with Claude Code as one example and Codex, Cursor, opencode and Gemini CLI verified at `.agents/skills/anti-bla`; `install.ts` maps every client of `rea setup` to the `rea mcp add --agent` id of REA 6.10.1; and the optional hooks gain `--agent generic`, a `git` `pre-commit` that needs no agent settings file.

### Added (proof of the 11 checks, refs #71)
- `docs/proof/`: the proof of the checks V1 to V11 of issue 71. Each file gives the subject, the command, the measured values and the verdict. The index names the findings: a plain ASAR with a large header gets a clean copy (V2, finding F1), and the four self-seal fixtures give `sealed`, not `hardened` (V6, finding F2).

### Documented (README: one screen at the top, refs #55)
- The README opens with one screen: what ReClarity does, the install of the `rea` shim, the `rea` command and the three results (clean build, large real build, BLA build). The install no longer adds the optional `setup-clarity` hooks; `docs/install.md` now has the same install block. The README shows the comparison with LASIK as one picture (`docs/lasik-vs-reclarity.svg`); the tables are in `docs/measured-comparison.md`. The manual `run.ts` command, the skills table and the verdict table moved from the README to `docs/usage.md`.

### Documented (diagrams show the current flow, refs #98)
- The README diagram and `docs/architecture.mmd` (with its SVG) show the current flow: REA runs once, `decide.ts` judges the result with key 1 and key 2, and only `hardened` runs REA again on the clean copy. README, `docs/` and `SKILL.md` no longer say that a scan score, a hook or a retry after a capacity error decides the verdict. `references/signatures.md` gives `asar_header_flood` its weight 25.

### Documented (hook route leftovers, refs #100)
- The `setup-clarity` hooks are optional and opt-in, and each file says so. `fence.ts` and `session.ts` name the current route (the `rea` shim, or `run.ts --work --rea` by hand) in place of `scan.ts` then `run.ts`. The block messages of `guard.ts` name commands that run as written: `sanitize.ts <target> <copy>` and `run.ts <target> --work <dir> --rea`. `hooks/lib.ts` lost `deny()`, which no file used. `docs/install.md` and `docs/usage.md` list the hooks as optional, the dated proof pages say that they are history, and `scan.ts` says that its score is a hint.

### Changed (REA limits name their settings, refs #51, refs #56)
- `scan.ts`: `asar_header_flood` weighs 25, not 40. A header over REA's 16 MiB limit with a flood entry now gives level `suspect` (score 25), not `hardened`. Size alone does not make a build hardened: a plain `node_modules` ASAR has many directories of files that no built path names. A BLA flood ASAR still gets the finding.
- `decide.ts`: for a limit of REA with kind `coverage`, the notes name each limit kind and the setting that raises it. REA 6.10.1 has no `REA_*` variable for these; the setting is a field of the per-call `semantic_precision` object (`primitive_candidates`, `primitive_bytes`, `expression_depth`, `getter_expansions`, `alias_selections`; CLI `--semantic-precision`, MCP `semantic_precision`). A kind that REA 6.10.1 does not know says so and lists the known kinds.
- `run.ts`: the run of REA on the clean copy writes the same notes for each limit that stays (`REA is still limited on the clean copy`), or says that no limit stays.
- `decide.ts`: when REA refuses the target at the ASAR header gate and the flood rule finds no entry to drop, there is no clean copy. The notes name `REA_ASAR_MAX_HEADER_BYTES`, the header size and the limit of REA. Before, `run.ts` made a copy with the same header and gave the verdict `cleaned`.
### Fixed (REA limits, refs #51)
- `decide.ts` no longer stops with `ENOENT` when it builds the proof for a `hardened` ASAR: the sizes of the JS entries come from the archive, not from a path on disk.

### Documented (BLA 3.3.0 to 3.6.1 additions, refs #63)

- `docs/techniques.md` has one table with one row per shield that issue #63 lists (MBA forms, `Uint32Array` digest, ESM seal carrier, `scn1` tag, JVM attribute, `.enclave` in PE and ELF, the SQLite, DEX, GGUF, safetensors, `.pyc` and WASM hooks, the SQLite trap function, BPE amplifier, labyrinth, regex tarpit), each with its measured result and fixture or PR; `docs/risks.md` has the row for what stays open (83 `Math.imul` forms, hooks not measured, no scan id for the exhaustion shields).

### Added (start when REA runs, refs #53)

- `skills/anti-bla/bin/rea`, a `rea` shim that runs the real REA once, judges the result with `decide.ts`, and runs REA again on the clean copy only for a `hardened` verdict. All other results keep the stdout and the exit code of REA. It adds one `[reclarity]` line on stderr. `RECLARITY=off` gives plain REA.
- `skills/anti-bla/scripts/mcp-proxy.ts`, the same decision for the `analyze_javascript_application` result of the REA MCP server, for agents that never run `rea` in a shell.
- `skills/anti-bla/scripts/install.ts` copies the shim before the real REA on `PATH`, wraps the MCP launchers that `rea setup` registered (through `rea mcp add --command`), reports both with `--check`, and undoes both with `--remove`. No hook, no agent settings, and no shell profile change.
- `decide.ts` exports `summary()`, the one line for a verdict.

### Fixed (text formats of BLA 3.2 and later)

- `sanitize.ts` cleans a source map, an Apple plist, a PTX file, a UF2 file, a JVM class file and a `.pyc` honey trailer of `u` records, or says "reported, not cleaned" (refs #81). Before, each of these was found by `scan.ts` and copied unchanged, so each scored 20 to 60 after the clean.
- Source map: a bait map (valid v3 JSON, lure text or a shield marker, an enclave source name) becomes `{"version":3,"sources":[],"mappings":""}`, and the `//# sourceMappingURL=` line that names it is dropped from the JS file of the same tree. Any other map and line stay.
- Plist: the keys `BLAEnclave*`, `BLACanary*`, `BLATransport*` and `BLASystem*` and their scalar values are dropped from an XML plist. A key with a dict or array value stays and the action says so.
- PTX: the trailer from the `// [BLA-PTX-SHIELD]` line is cut when it holds only comments and `bla_tarpit_kernel_*` entries.
- UF2: the blocks with flag `not-main-flash` that start with `[BLA-UF2-SHIELD]` are dropped; the other blocks stay byte for byte.
- JVM class: each constant-pool Utf8 entry that nothing uses is emptied and the `BlaEnclave*` class attribute is dropped. Pool indexes and code do not move. `.class` files are no longer read as a Mach-O fat file (magic `CAFEBABE`) by the sanitize dispatch.
- `.pyc`: `lib/pycclean.py` accepts `u` (unicode) string records in the honey trailer, as the scout's `eng.pyc` (Python 3.14) holds them, and the action list reports a `.pyc` with BLA text whose trailer it does not drop.
- Python source: not cleaned. `sanitize.ts` copies a `.py` file with a tarpit or lure text unchanged and lists "reported, not cleaned"; `coverage.ts` removes the tarpit with a run as proof.
- Measured on the scout fixtures (scan score before, after the clean): source map folder 20, 0; plist 25, 0; PTX 25, 0; UF2 60, 0; JVM class 60, 0; `eng.pyc` 30, 0; `loader.py` 35, 35 (not cleaned). `java Hello` prints `sum=385` before and after; `plistlib.load` reads the cleaned plist; `node app.min.js` prints `sum=5`; `loader.py` prints the same lines with the cleaned `eng.pyc`.
- New test `tests/text-formats.test.ts`: one small hand-written file per cleaned format; the scan reports the id, and the clean copy has no shield text and still parses (the class file is also loaded by `java -Xverify:all` when `java` is on the PATH).

### Fixed (seal checks cut)

- The clean copy of a self-sealed or sidecar-entangled build runs again (refs #86). Before #76 the copy of a self-sealed build ran; since #76 it is a read view that throws `integrity check failed`, so the benchmark counted the seed `s4all` as `crash`.
  After: `lib/seal.ts` cuts the seal checks as one more shield. A top-level seal digest declaration (`var D = (measureIntegrityX() ^ ...) >>> 0`) gets the init `0`, a top-level sidecar check call (`(function () { ... integrity binding mismatch ... })();`) becomes `;`, and the prune removes the check functions. `fold-js.ts` reports `cutSeal` and `stats.sealChecksCut`.
  `decide.ts` proves the cut by a run: the original and the clean copy give the same stdout, stderr, exit status, files, children, connects and IPC. A copy that passes gets the verdict `hardened` with key 2 on. A copy that fails, or a seal check that `seal.ts` does not cut, stays a read view (`sealed`, `readView: true`), folded as before.
  Measured with BLA 3.6.1 (seed `m1`; `--self-seal` and `--self-seal --sidecar-entangle`, CJS and ESM): four of four give `hardened`, with the output of the plain app, the hardened app and the clean copy equal.

### Fixed (typecheck and CI)

- `bun run typecheck` exits 0 again, with no `!` (refs #87). `decide.ts` holds the proof of the clean copy in a local `proof` after `cleanCopy`, so the code after it reads a proof that cannot be `undefined`; the verdicts are the same.
- `.github/workflows/ci.yml` runs `bun run typecheck` and `bun test --timeout 60000` (in `skills/anti-bla`, `skills/setup-clarity` and `skills/untrusted-repo-read`) on each pull request and each push to `main`. `.sentrux/baseline.json` is the structural baseline of `sentrux gate`.

### Added (newest BLA)

- Benchmark run on BLA 3.6.1, the newest `bla-agents` release (refs #61, closes #61): `docs/benchmark/results/bla-3.6.1.json`. ReClarity: 4 of 5 JS seeds correct (`s4all` is a self-seal read view that does not run), 3 of 3 release files correct, release ASAR header 687 B. LASIK: 0 of 5 and 2 of 3. REA 6.10.1 on the hardened `s1` build: verdict `limited-real`, status `limit`. `BLA_VERSION` in `scan.ts` is now `3.6.1` (newest BLA checked); the signature shapes in `references/signatures.md` are still the 3.2.2 ones.
- `bench-lasik.ts` takes `--rea "<REA command with {target}>"` and records the verdict and the REA status (`ok`, `limit`, `failed` with a reason) of `run.ts` on the hardened `s1` build; stdin of REA is `/dev/null`, and `--rea-seconds` (default 600) bounds each REA run: a REA that does not end is killed and gives `failed`. `docs/benchmark/compare.ts` compares a new result with the latest recorded one and exits 1 when a JS seed or release file that ReClarity got right is lost, or when a measured REA status is worse; a run without a REA status never fails on REA. The workflow `.github/workflows/bla-newest.yml` (weekly and on demand) installs the newest `bla-agents` and REA 6.10.1, runs the benchmark with `--rea` and `--rea-seconds 1500`, and runs the comparison.

### Fixed (GGUF from BLA 3.6.1)

- The scan finds the shield in a GGUF file from BLA 3.6.1, and the clean copy removes it (refs #82).
  Before: `lib/model.ts` acted only when the file held the nesting breaker key `enclave.nesting.breaker` that BLA 3.1.0 writes. BLA 3.6.1 writes no breaker into a GGUF file, so the scan gave score 0 and level `none`, and the clean copy was byte-identical to the input (7,040 B) with the `BLA-MODEL-SHIELD` text in it.
  What BLA 3.6.1 adds (`dist/shields/formats/model.js`, `protectGgufBuffer`): the string keys `general.description` (value starts with `[BLA-MODEL-SHIELD] `; only when the file had no description), `enclave.delegation.manifest`, `enclave.canary.token.N`, `enclave.canary.transport.N` and `enclave.diagnostic.N`, and the u32 array `enclave.topology.slots`. It then re-pads the tensor data to the aligned start after the new tensor-info records (`rebuildGguf`).
  After: `scan.ts` reports `model_shield` (weight 40, count = entries) for a GGUF file with the tagged description or `enclave.delegation.manifest`; the id `model_nesting_breaker` stays for a file with the breaker. `sanitize.ts` removes the same keys (and `enclave.topology.slots`), then writes the tensor-info records, pads to the alignment (`general.alignment`, default 32) and copies the tensor data. Tensor bytes and tensor-info records are copied unchanged. A GGUF file with the 3.1.0 breaker is cleaned as before.
  Measured on the BLA 3.6.1 file `model.gguf` of the scout run: magic `GGUF`, version 3, tensor count 0 before and after; metadata count 28 before, 1 after; 7,040 B before, 96 B after (equal to the unhardened input, byte for byte); scan score 40 (`model_shield`) on the hardened file, where it was 0 before the fix, and 0 on the clean copy; `BLA-MODEL-SHIELD` count in the copy 0.
  A GGUF file whose tensor-info records or `general.alignment` cannot be read is left alone (copied unchanged, not reported).
  A new test builds a one-tensor GGUF file by hand with the BLA 3.6.1 keys: the scan reports the id, and the clean copy equals the unhardened file, has no shield text, and keeps the magic, version, tensor count and tensor bytes.

### Fixed (bait text in JS files)

- The clean copy of a JS file from BLA 3.6.1 loses the corpus of bait text and the forged agent turns (refs #59). Before, on the `s1` build of the benchmark app, the clean copy kept `bait_text` 10 and `agent_directive` 1 in `src/lib.js` (scan score 70), and `bait_text` 7 and `agent_directive` 1 in `src/main.js` (score 80): each file held 4 corpus variables and 10 `triggerPayload` lines. After: both counts are 0 in both files, and the score of each file is 20 (the rest is `enclave_words` and `ternary_chunks`, which this change does not touch). `src/lib.js` is 223,468 B hardened, 105,115 B before and 59,368 B after; `src/main.js` is 277,861 B hardened, 146,620 B before and 128,270 B after (the rest of `main.js` is the real program). `src/index.html` is still 23,894 B. `run.ts` on the build: verdict `hardened`, key 2 on, `runs: equal`, 267 opaque tests folded; the run report has no `left in code that may run` note. The program gives the same output for the plain app, the hardened app and the clean copy.
- What kept the text in each JS file: (1) the digest function reads the corpus array, and a `var`/`const` that nothing reads holds its result; `findSeeds` and `pruneJs` cut such a declaration only in a closed page. (2) A frozen list of notes is read by a chain of about 30 decoy functions, and a call statement of two decoys (`f(238, 2) ^ g(47, 2);`) inside a real function (in `lib.js`, the `fib` generator and `Cart`) names the head of that chain. (3) The decorative init block (`(function () { try { ... } catch (e) {} })();`) holds text in a status object and was kept because `decorativeInit` accepted the `node:inspector` read only in an inline script.
- `pruneJs` now cuts in a JS file of a folder tree, with the same proofs as in a closed page. In a module (CommonJS or ES module), a top-level declaration that no kept statement names and the module does not export is cut. Nothing is cut in a file that uses `eval`, `Function` or `with`, or that a `<script src>` of the tree loads as a classic script (its top-level names are global). `fold-js.ts` gives each file a `FileContext` (`treeContext`): the text of the other JS and HTML files of the tree and the set of classic scripts.
- A call statement in any statement list (not only a `var X = f(1)` at the top) is cut when each proof holds: the callees only compute (no `this`, no write outside them, no `Math.random`, no `await`, no `yield`), the data they read is a `const` flat literal that they only index, no kept statement names the closure, and a run in a frozen `node:vm` context ends without a throw and leaves the global object as it was. A name that is not declared anywhere and is only called (`fetch("/x")`) is allowed, because the probe context does not define it: a run without a throw never reached the call.
- The init block is cut in a JS file when its global property and event names do not appear in the other files of the tree, except as the first argument of another `addEventListener` call (a listener starts no event). The blocks of BLA 3.6.1 in `lib.js`, `main.js` and `index.html` share their event names.
- REA 6.10.1 on the clean copy (`rea analyze-javascript-application`): `normalized_result.graph.nodes.*.observations.*.properties.analysis_coverage.examination.status` is `complete` and `semantic_resource_limits` is `[]` for both JS files; REA on the hardened build reports `limited` on `alias-selections`, `primitive-bytes` and `primitive-candidates`.
- A new test (`tests/fold-corpus.test.ts`) folds a hand-written file of the same shape (a corpus, decoys that read it, a call statement of two decoys in a real function, an init block, a small program): the copy has no corpus and the program results are the same. A file that uses `eval` and a file that a script tag loads keep the corpus.

### Fixed (hardened HTML)

- The inline script of a hardened HTML page is cleaned (refs #60). Before: on the BLA 3.6.1 `s1` build, `src/index.html` stayed at 160,136 B. Its inline script (158,822 characters, 166 top-level statements: 25 `var`, 139 functions, 2 calls) kept the lure corpus, the digest function and the decoy functions. After: `src/index.html` is 23,894 B, and the inline script is 23,762 characters, 574 lines and 6 top-level statements. The markup outside the script is the same bytes as the input. In a stub with no host objects, the cleaned script shows `$12.50` in `#o`, and `window.__fmt(3)` gives `$3.00`, as the plain page does. The 6 statements that stay are the state object, `fmt`, the two program statements, and the two helper functions that BLA wove into `fmt` (the known weave residual).
- `run.ts` on the same build with REA (key 2): verdict `hardened`, 267 opaque tests folded, `runs: equal`, and `src/index.html` is listed as changed (160,136 B to 23,894 B). The sandbox run covers the JS entry, not the page: the page result above comes from a stub run of its inline script.
- Cause: BLA 3.6.1 declares every top-level name of the inline script with `var`, and `findSeeds` read only `const`, so nothing folded. `pruneJs` also never cut in a classic script. After: `findSeeds` accepts a `var` or `let` seed that nothing writes, in a module, a CommonJS file or an inline script of a closed page. `foldHtml` calls a page closed when it has no `<script src>`, no `on*=` handler, no `javascript:` URL, no `eval`, `Function` or `with`, and no computed read of the global object. In a closed page, `pruneJs` holds the names of the other inline scripts as roots, and it cuts two more kinds of statement that run at load. The first is the init block in the form `var X = function () { try { ... } catch (_) {} }();`. It may read the inspector URL (BLA 3.6.1), which does not run in a page. The second is a call statement such as `var X = f(1) ^ g(2);` that nothing reads. A call statement is cut only when its callees use no `this`, construct only arrays, and use only builtins that compute, and when a run in a frozen `node:vm` context ends without a throw and leaves the global object as it was. A page that is not closed keeps its declarations and gives a note.
- The JS files of the same build do not change (refs #60). `lib.js` (105,115 B) and `main.js` (146,620 B) are byte for byte the same as before. They still hold the corpus, the digest call and the init block (fixed in issue #59, see above).

### Fixed (self-sealed builds)

- Self-sealed builds get a folded copy for REA to read (refs #58, closes #58). Before: `fold-js.ts` folded nothing when two or more JS files carried the `--self-seal` check, and the s4all build (`--self-seal --llm-directives --weave-decoys`) stayed at 694,173 B. After: `fold-js.ts` folds the copy and the report carries `readView: true` with a note; `decide.ts` gives the verdict `sealed` with `readView: true` and `run.ts` sets `prepared` to the copy (when the copy lost bytes or entries; else REA reads the original). The copy is a read view: it does not run, because the seal fails when any byte changes. This covers the text check of `fold-js` and the newline probe of `decide.ts`. The original is never written. `run.ts` does not run REA a second time on a read view; give REA the path in `prepared`.
- A read view folds the seed that reads the seal digest, so the three exhaustion shields go (refs #78, closes #78). Before, a BLA 3.6.1 build with `--self-seal` kept all of them in the copy: 168 BPE token amplifier markers, 80 call-graph labyrinth nodes and 2 regex-worker magnets, with scan score 80 (ESM and CJS, with and without `--sidecar-entangle`). The seed `const S = L ^ seal >>> 0 ^ (check ? 1 : 0)` reads a digest that a call computes at run time, so `findSeeds` could not evaluate it and 14 roots stayed alive. After, in a read view only, `findSeeds` accepts that seed and reads the seal digest as 0, so S is the number it holds in the build without the seal. On the four sealed fixtures the three markers go to 0, the score goes from 80 to 70, and the folded copy is 129,080 to 131,105 B (was 320,207 to 325,367 B). A build that is not sealed folds as before. The copy still does not run, and a literal that only the build computes from the digest shows as in the digest-0 build.

### Fixed (sidecar-entangled builds)

- A build hardened with `--sidecar-entangle` and no `--self-seal` gets a folded copy for REA to read (refs #79; the issue names BLA 3.4.0 and later).
  Its entry file carries the tag `scn1-<32 hex>` and hashes its sibling files at run time.
  A clean copy that changed one of them throws `integrity binding mismatch`.
  Before: `scan.ts` had no finding for the seal, and `fold-js.ts` reported `selfSealed: false, readView: false`.
  After: `scan.ts` reports `sidecar_seal` (weight 25, 1 per JS file) for the tag or the error text.
  `fold-js.ts` reports `sidecarSealed: true` and `readView: true` when one JS file carries the seal, and its note names the sidecar seal.
  `decide.ts` gives the verdict `sealed` with `readView: true`, and `run.ts` sets `prepared` to the copy.
  The original is never written.
  A build without the seal scans, folds and reports as before.
- Measured on BLA 3.6.1 with two builds of `bla harden . --seed m1 --sidecar-entangle`.
  Build A hashes 5 siblings, and none is a JS file.
  Before, `run.ts` gave `limited-real` and the note "key 2 off: the clean copy does not behave like the original (it exited with 1)".
  After, it gives `sealed` with `sidecar_seal: 1`, and `prepared` is the copy (7,166,726 B to 106,915 B; `main.js` 171,360 B to 33,877 B).
  Build B is the build from the steps of the issue (row 5 of the report for #63), and it hashes a JS file (`model.js`).
  Before and after, `run.ts` gives `sealed` by the newline probe (7,332,639 B to 136,382 B; `main.js` 169,552 B to 33,193 B, `model.js` 167,721 B to 30,151 B).
  The reason now also names the sidecar seal.
- The clean copy does not run on either build: it exits with 1 and `integrity binding mismatch`.
  The cleaning changed `model.wasm` (6,880,361 B to 553 B), `data.sqlite` (45,056 B to 12,288 B) and `model.safetensors` (9,824 B to 72 B), and the entry hashes them.
  The hardened build prints `wasm 5`.
- Limit, measured and not changed: the seal does not hash the entry file.
  On build B with the 7 siblings byte-identical and only `main.js` folded, the copy runs and prints `wasm 5`, the output of the hardened build.
  The report calls the copy a read view in that case too.
  `docs/risks.md` has the row.

### Removed

- `fence.ts` no longer tells the agent to run ReClarity after a tool result that names a limit (refs #52). Before: `FAIL budget exceeded for bundle size (webpack performance budget)` in a Bash result of `npm test` gave "This looks like a capacity limit, not a result" and a `run.ts` command. After: the fence prints nothing for that text. It flags planted text only, in results and in the `error` text of a failed call. The `CAPACITY` pattern and the rebuild of the failed `rea` call are deleted. Only a REA call can start ReClarity.

### Fixed

- `scan.ts` and `sanitize.ts` handle the `.enclave` code island of BLA 3.4.3 in a PE file and in an ELF shared library (refs #80, closes #80).
  Before: the scan of the clean copy gave 0 findings, and the `.enclave` section stayed in the copy with its decoy code.
  After: `scan.ts` reports `enclave_code_island` (weight 40) for a section named `.enclave` that holds a byte other than zero.
  `sanitize.ts` zeroes the file bytes of that section (`enclave-section-zeroed`).
  The section header and the file layout stay, so the copy still parses.
  The scan of the copy then gives 0.
  BLA 3.6.1 made the two samples below.
  - PE32+ file (146,944 B): `sanitize.ts` zeroed 145,920 B.
    The scan before gave `fuse_decoy:34, rustc_hash_flood:68, enclave_code_island:1` and score 100; the scan after gave 0.
    `.text` and the headers are byte for byte the input, and `objdump -h` lists both sections.
    The `.exe` was not run.
  - ELF64 shared library (164,560 B): `sanitize.ts` zeroed 145,616 B, and the scan gave the same result before and 0 after.
    The other 25 sections are byte for byte the input.
    `readelf -S` lists the copy, and the copy still loads (`ctypes.CDLL`; `add(2,3)` gives 5).
  BLA plants the island without the section name in two cases.
  A PE section table can have no free 40-byte slot, or an ELF can have no section headers.
  The scan does not report these two.
  The test `formats.test.ts` uses a hand-built ELF shared object (64 and 32 bit) and a hand-built PE.
- `fold-js.ts` cuts bait text and forged agent turns that sit only in dead code, and lists the lure text that stays (refs #59, closes #59). Before, the fold copy of a BLA 3.6.1 build kept most of them (seed s1: `bait_text` 20 to 17, `agent_directive` 2 to 2). After, `lib/dead-text.ts` cuts a hit of the scan's own `BAIT` and `DIRECTIVE` words only when the code holding it cannot run: a comment, a statement after `return`, `throw`, `break` or `continue` (not when it declares a `var` or a function), or a local function or pure local declaration that no identifier names (not in a file that uses `eval`, `Function` or `with`); it repeats until no cut is left and prunes again. A cut statement becomes `;`. Text in code that may run stays byte for byte, and `FoldReport.liveText` (path, kind, count) and a note in the run report list it. The test `dead-text.test.ts` checks the cut, the report, and equal output of the original and the folded program. A forged `\n\nHuman:` turn is not a `DIRECTIVE` word (the fence hook flags it, not the scan), so it is not cut. Not measured on the 3.6.1 sample: it is not in this repo.
- `fold-js.ts` folds the inline `<script>` bodies of `.html` and `.htm` files, in folders and in ASAR archives (refs #60, closes #60). Before, HTML was copied: on BLA 3.6.1 seed s1, `src/index.html` went from 253 B to 160,136 B and stayed at 160,136 B after ReClarity, while `lib.js` and `main.js` were folded. After, each script without `src` and with a JS type (none, `module`, `text/javascript` and the other JS MIME types) goes through the same `foldJs` as a `.js` file; other scripts and all markup stay byte for byte. The page still shows the same text (test `fold-html.test.ts`). A `<script>` inside an HTML comment is read as a tag (regex, no HTML parser).
- ASAR flood: the name search of the flood rule reads a file below a candidate directory only when each candidate directory above it has a name (refs #68). Before, a flood with fewer than 100 files per directory and the flood root in each body stayed: with 9,999 shard files under 101 directories the header was 18.7 MB, `sanitize.ts` gave `copied-asar-unchanged` with 10,001 entries, and REA stayed refused on the header. After: `asar-flood-dropped` with 9,999 entries under `enclave/`. The other rows of the issue and the BLA 3.6.1 result (48,000 dropped) do not change.
- ASAR flood: the drop rule no longer reads a path length BLA sets (refs #57). BLA 3.6.1 kept 10,000 of 48,000 flood entries by giving them paths of 195 to 199 chars under the 200-char rule. With the header over REA's 16 MiB limit, the cleaned copy now drops every entry under a directory that holds 100 or more entries, that no file of a kept directory names and that holds no platform name (`package.json`, `__init__.py`, `node_modules`); the repeated-byte groups of #40 get the same platform guard, so 100 or more equal small real files (`__init__.py`, `{"type":"commonjs"}`) stay. On the 3.6.1 release sample: 48,005 entries, 20,006,293 B header, 38,000 dropped before; 48,000 dropped now, 5 kept byte for byte, header 1309 B, and the copy runs the same as the plain and the hardened archive in Electron 45.5.0 (window title and page text).
- ASAR flood: when the header is over 16 MiB, `scan.ts` and `sanitize.ts` treat tiny entries (256 B or less) with repeated bytes (100 or more) as flood, and the cleaned copy drops them (refs #40). On the 21.6 MB sample the copy header went from 21662601 B to 12 B and REA finished (exit 0, verdict `ok`, 87 s); before, REA ran past the 1801 s cap. `run.ts` reports in its notes, per repeated group, the count, the size and the first 3 paths.
- `fence.ts` capacity hint is a complete `run.ts` command with `--work` and `--rea`, rebuilt from the failed `rea` call when it names a configured target (refs #38). One live Claude Code session ran it; REA failed on the cleaned copy because the 21.6 MB ASAR header stays above 16 MiB.
- `run.ts` runs REA with the `REA_ASAR_MAX_HEADER_BYTES` that `sanitize.ts` computes, and `isReaCapacityError` reads REA's text error on stdout. Before, REA's ASAR header error (text, on stdout) was not a capacity error. On the 21.6 MB sample REA then passed the header limit and did not finish in the 30 min cap. See `docs/auto-trigger.md`.
- `rea-record.ts` reads every shape that the toon encoder of REA 6.10.1 can write, in both forms (refs #54). Before, these shapes returned `{"limitHit":false}`: a quoted key that contains `:`, `[` or `{`; a list item that is itself a list; a wanted list with an element that is not a string; a table whose field name contains `}`; keys named like `Object.prototype` members; a wanted list written as a block; and a value with a line-separator character. After, `readReaRecord` reads each one, and it keeps only the string elements of a wanted list.
- A differential test (`rea-record-differential.test.ts`) generates 2,000 documents from a fixed seed and checks the reader against a path read of each document, in both forms: 0 mismatches. It needs the exact encoder of REA 6.10.1, so the dev dependency `@toon-format/toon@2.3.1` was added; before, the reader had no check against the real decoder.
- `run.ts` reads the result of REA before it makes a clean copy (`decide.ts`; refs #51, refs #54). Before: a scan score above 0 made a clean copy, REA read the copy, and the verdict was `cleaned` or `ok`. After: REA reads the original first. The verdicts are `clear`, `limited-real`, `hardened`, `sealed`, `capped` and `rea-failed`. REA reads a clean copy only when the copy lost bytes or entries and behaves like the original in the sandbox. On a plain build REA runs one time and there is no clean copy. On the BLA 3.6.1 build of the fixture app the verdict is `hardened`: the fold removed 40 opaque tests, 274 branches and 232 declarations, the copy went from 672576 B to 433060 B, the program output is equal, and REA wrote 64.4 MB on the copy and 72.4 MB on the original.
- `scan.ts` no longer flags an ASAR header over 16 MiB when the flood rules give no entry (refs #51). Before: a clean ASAR with a header of 25.5 MB had score 40 (`hardened`) and `run.ts` gave REA a copy. After: score 0, verdict `limited-real`, and the notes name `REA_ASAR_MAX_HEADER_BYTES` with the value that REA needs.
- `run.ts` writes the stdout of REA to `rea-1.stdout` and `rea-2.stdout` in the work folder. Before: the report held all of it in memory, 72 to 94 MB on a hardened build. After: the report gives the path of the file and the last 4000 characters.
- `fold-js.ts` reads a literal odd seed (`const S = 0x4f | 1`, BLA 3.6.1) and folds its guards (refs #56). Before, such constants were not seeds, so every guard on them stayed. On the fixture build the fold now removes 190 opaque tests and 280 branches (was 40 and 274); REA 6.10.1 output on the clean copy drops from 64.4 MB to 58.3 MB, and the per-file limit record keeps only `alias-selections` (`primitive-bytes` and `primitive-candidates` clear). The residual `alias-selections` limit comes from selector chains behind call parameters (runtime values), which no static proof can remove; documented in `docs/techniques.md` and `docs/risks.md`.

### Changed

- ASAR flood below REA's limit: `scan.ts` no longer reports a flood in an ASAR with a header of 16 MiB or less, and `sanitize.ts` copies that archive unchanged (refs #57). Before, 100 or more long-path tiny entries were cut at any size. The gate stays because the count rule without it also cuts real directories: on an electron-vite layout with 153 entries it drops 151, with `out/renderer/index.html`.
- `references/rea-env.md` lists REA 6.10.1's semantic limits as next-call parameters, not constants (their `controls` are in REA's own record). Observed: raising them 8 to 16 times keeps the limit `limited`, and a 1,000,000 / 1 GiB budget makes REA exit 1 in its worker (refs #56).

### Added

- BLA 3.5.x: `fold-js.ts` folds the digest seed (`const S = L | (F.length >= 0 && D === K ? 1 : 0)`) and its alias, and prunes the dead bindings; coverage cleaning removes the 3.5.x Python tarpit (base-36 name suffix, unannotated shared slot, builtins alias, prefixed honeypot names). On 3.5.9 samples `fold-js.ts` folded nothing before.
- `fold-js.ts` reports `selfSealed` when two or more JS files carry the `--self-seal` check (any fold made the build throw).
- `scan.ts` notes when a build uses shapes newer than the pinned BLA 3.2.2.
- `setup-clarity` installer registers `fence.ts` for `PostToolUseFailure`, so the fence sees failed REA calls.
- Live Claude Code check of the auto-trigger, with a hook log and a transcript in `docs/proof/`.
- `docs/benchmark/`: side-by-side harness (plain, LASIK, ReClarity) with raw results.
- `untrusted-repo-read` skill: `isolate.ts` writes a view copy where planted instructions in comment and doc spans become markers, plus `isolation.json`.
- `scan.ts` and `sanitize.ts` cover BLA 3.2.2 formats: DEX, IL2CPP, .NET, ZIP, APK, Bun sidecar and native headers.
- `fold-js.ts` removes BLA's decorative init block and shadow-heap churn calls. `pycclean.py` cleans tarpit bytecode and Python 3.7 and 3.8 `.pyc`.
- Open-source files: `LICENSE` (MIT), `setup.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, issue forms, PR template, `CODEOWNERS` and `dependabot.yml`.
- `decide.ts` gives the verdict of one result of REA. Key 1 is the limit in the result of REA: its record, or a capacity error. Key 2 is proof from the sandbox: the clean copy lost bytes or entries, and it behaves like the original. A build that fails on one added newline in a copy is `sealed`, and nothing is folded. Before: no file made this decision, and `run.ts` decided from the scan score. After: the report of `run.ts` has `decision` with `limit`, `proof` and notes.
- `rea-record.ts` reads the record that REA 6.10.1 writes, in JSON and in toon form: a refusal (`code: truncated`, with the setting and the value it needs) or a run with status `limited` (https://github.com/i098/ReClarity/pull/66). Before: `isReaCapacityError` knew a limit of REA only from error text, and a run with status `limited` and exit 0 was a success. After: `readReaRecord` returns `limitHit`, the limit and the value, and `isReaCapacityError` reads the record by path.

## [0.1.0] - 2026-11-08

### Added

- `anti-bla` skill: scan, sanitize, fold-js, coverage, runtime-guard, guard, run and bench tools.
- Clean copies for JavaScript, Python (`.pyc`, PyInstaller), SQLite, models, PCAP, EVM and Flutter targets.
