# V4: a BLA 3.6.1 hardened folder

The plan says: "Verdict `hardened`. Program output equal. Original hash equal. REA read the copy."

## What was run

- A fresh copy of `main` at `b32c6b5`, a new `HOME`, the shim first on `PATH`.
- The subject is a BLA 3.6.1 hardened shop seed (`--llm-directives --weave-decoys`): `package.json` (55 B), `src/index.html` (160,136 B), `src/main.js` (277,861 B), `src/lib.js` (223,468 B).
- `bun skills/anti-bla/scripts/scan.ts <folder>`: score 100, level `hardened`. Findings: `bait_text` 20, `agent_directive` 2, `enclave_words` 653, `decoy_ipc` 4, `runtime_guard` 6, `ternary_chunks` 61, `opaque_predicate` 528, `selector_pyramid` 2, `string_doubling` 2, `getter_ring` 2.
- Command: `rea analyze-javascript-application <folder>`. The counting wrapper recorded each call, and `decide()` ran offline on call 1.
- Two independent checks of the program output:
  1. A fixed set of 50 calls of the seed's library API, run with `node` against the plain seed, the hardened seed and the clean copy.
  2. The real renderer: Electron 45.5.0 under Xvfb loads the page of each of the three builds and reads `document.title`, the page text and one call of `window.__fmt`.

## Result

| Fact | Value |
| --- | --- |
| Verdict | `hardened` |
| Seconds | 116.1 |
| REA calls | 2 |
| Call 1 (original) | exit 0, 94,155,603 B, 2 sources `limited` (`alias-selections`, `primitive-bytes`, `primitive-candidates`) |
| Call 2 (clean copy) | exit 0, 64,795,383 B, 2 sources `complete` |
| Line of ReClarity | `hardened: 461 declarations, 267 tests, 420 branches and 449933 bytes removed; the program output is equal (REA status limited (alias-selections, primitive-bytes, primitive-candidates)); REA read the clean copy` |
| Original hash | equal before and after: `860a2a2ab19c…` |
| Clean copy | 4 files, 661,520 B to 211,587 B. `src/lib.js` 223,468 to 59,368; `src/main.js` 277,861 to 128,270; `src/index.html` 160,136 to 23,894 |
| Sandbox proof | `runs: equal` (stdout, stderr, exit status, files, children, network connects, IPC) |
| 50 library calls | equal for the plain seed, the hardened seed and the clean copy, sha256 `25293931e5759319` |
| Electron | `RESULT {"title":"Shop","text":"$12.50","fmt":"$12.50"}` for all three builds, exit 0 |
| Temp folder | empty after the call |

Notes of `decide()`:

- `key 1 on: REA hit a limit. Its record says status limited, limits alias-selections, primitive-bytes, primitive-candidates.`
- The three limit notes name the setting that raises each budget. REA 6.10.1 has no `REA_*` variable for these three.
- `key 2 on: the clean copy lost 0 files and 449933 B. The fold removed 267 opaque tests, 420 branches and 461 declarations in 3 JS files.`

## Verdict

Pass on all four points of the plan. The original is unchanged, REA read the copy, and the program output is equal by three independent checks.

## Limit

- The seed is one BLA 3.6.1 build, not a family of builds.
- The library-call check runs the seed's own API with `node`, and the Electron check runs the real page. Both compare three builds of the same seed.
- Electron 45.5.0 is the version of the task `reclarity-asar-flood-57`, not the newest one.
