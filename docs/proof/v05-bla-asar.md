# V5: a BLA 3.6.1 ASAR with 48,000 flood entries

The plan says: "Verdict `hardened`. REA exits 0 on the copy. The copy gives the same result in Electron."

## What was run

- A fresh copy of `main` at `b32c6b5`, a new `HOME`, the shim first on `PATH`.
- The subject is a hardened ASAR of the shop seed (24,450,715 B, sha256 `7a810cc3dda3177a…`): 48,000 small entries under `enclave/shards/`, header 20,006,293 B, and the app under `src/` plus `enclave/hardware-tee-bridge.js`.
- `bun skills/anti-bla/scripts/scan.ts <asar>`: score 100, level `hardened`. Findings: `asar_header_flood` 48,000, `bait_text` 24, `agent_directive` 3, `enclave_words` 955, `decoy_ipc` 5, `runtime_guard` 9, `ternary_chunks` 62, `opaque_predicate` 722, `selector_pyramid` 3, `string_doubling` 3, `getter_ring` 3.
- Command: `rea analyze-javascript-application <asar>`, then an offline `decide()` on call 1, then the Electron check of three builds: the plain ASAR (3,744 B), the hardened ASAR and the clean copy.

## Result

| Fact | Value |
| --- | --- |
| Verdict | `hardened` |
| Seconds | 66.9 |
| REA calls | 2 |
| Call 1 (original) | exit 1, 3,046 B: REA refused at the header gate (`truncated`, `asar-header`, `asar.max_header_bytes` 16777216, `required_value` 20006304) |
| Call 2 (clean copy) | exit 0, 68,536,036 B, 3 sources `complete` (`src/main.js`, `enclave/hardware-tee-bridge.js`, `src/lib.js`) |
| Line of ReClarity | `hardened: 462 declarations, 268 tests, 420 branches and 24236116 bytes removed; the program output is equal (REA refused at asar-header; set REA_ASAR_MAX_HEADER_BYTES=20006304 to read the original); REA read the clean copy` |
| Original hash | equal before and after: `7a810cc3dda3177ac5360557f66f39337ad37c91eacdc5c2b01e9d2019648df3` |
| Clean copy | 24,450,715 B to 214,599 B: 48,000 entries dropped, header 20,006,293 B to 1,309 B. The sanitized copy was 664,841 B; the fold then cut 462 declarations, 268 tests and 420 branches in 3 JS files |
| Sandbox proof | `runs: equal` |
| Electron | `RESULT {"title":"Shop","text":"$12.50","fmt":"$12.50"}` for the plain ASAR, the hardened ASAR and the clean copy. Exit 0 for all three |
| Temp folder | empty after the call |

Notes of `decide()`:

- `key 1 on: REA refused the target at asar-header. … Set REA_ASAR_MAX_HEADER_BYTES=20006304 in the environment of REA to read the original.`
- `48000 entries dropped; 48000 under enclave/shards/, header 20006293 B -> 1309 B`
- `key 2 on: the clean copy lost 0 files and 24236116 B. The fold removed 268 opaque tests, 420 branches and 462 declarations in 3 JS files.`

## Verdict

Pass on all three points of the plan: `hardened`, REA exits 0 on the copy, and the copy gives the same result in Electron.

## Limit

- The clean copy is 214,599 B. The earlier measurement of the same build (probe P15 of the plan) gave 5,232,098 B, because the flood rule now drops every entry under `enclave/shards/` instead of only the entries above a count. The smaller copy still passes the run proof and REA reads it.
- The Electron version is 45.5.0.
- One run of each build.
