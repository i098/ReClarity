# V7: a BLA build with every fixed word renamed

The plan says: "Key 1 still on. Never `clear`."

## What was run

- A fresh copy of `main` at `b32c6b5`, a new `HOME`, the shim first on `PATH`.
- The subject is the V4 build with every fixed word of the tools renamed, in every file, with the same case:
  - `scan.ts`: `enclave`, `attestation`, `tpm2_`, `vsock`, `hardware-sealed`, the decoy IPC names, the `_blaS`/`_blaLocalMath` names.
  - `textfmt.ts`: the shield marker and the enclave words.
  - `guard-markers.ts` and `skills/setup-clarity/hooks/lib.ts`: the guard words and the hook signals.
- `bun scripts/scan.ts` on both builds, `node src/main.js`, the 50 library calls, Electron, and `rea analyze-javascript-application <renamed>`.

## Result

| Word class | Before | After |
| --- | --- | --- |
| enclave | 964 | 0 |
| bait | 27 | 0 |
| directive | 3 | 0 |
| shield marker | 12 | 0 |
| decoy IPC | 5 | 0 |
| enclave name | 3 | 0 |
| guard strong | 9 | 0 |
| guard weak | 24 | 0 |
| hook signals | 3 | 0 |
| `js_bla_name` | 0 | 0 |

- Bytes: `src/index.html` 160,136 to 160,048; `src/main.js` 277,861 to 277,763; `src/lib.js` 223,468 to 223,371; `package.json` unchanged.
- Scan of the original: score 100. Scan of the renamed build: score 70, level `hardened`, and only the structural findings stay: `ternary_chunks` 61, `opaque_predicate` 528, `selector_pyramid` 2, `string_doubling` 2, `getter_ring` 2.
- The shim: verdict `limited-real`, 1 REA call, exit 0, 63.8 s, 94,158,278 B. REA status: 2 sources `limited` (`alias-selections`, `primitive-bytes`, `primitive-candidates`).
- Line of ReClarity: `limited-real: REA status limited (alias-selections, primitive-bytes, primitive-candidates); the target is not proven hardened, so nothing was changed`.
- The renamed folder hash did not change: `227811b0d8ba9a7c…`.

## Verdict

Pass on the plan's point. Key 1 is on: REA hit a limit and the shim names it. The verdict is not `clear`, and no fixed word of the target made the trigger miss.

## Limit: the rename changed the program's own output

The renamed build does not run like the original, so the second key could not be proven:

| Check | Original | Renamed |
| --- | --- | --- |
| `node src/main.js` | `no electron` | `g{9lImjMsfW` |
| 50 library calls | `["price US",18.19]` | `["price US",16.769408584942564]` |
| Electron | `RESULT {"title":"Shop","text":"$12.50","fmt":"$12.50"}` | `RESULT {"title":"","text":"","fmt":null}` and `ERR_FILE_NOT_FOUND` for a garbled file name |

The build computes a file name from a payload that this rename also changed. So the verdict stayed `limited-real`, and `decide()` wrote: `key 2 off: the clean copy does not behave like the original (these channels differ: stdout, electron:ipcMain.handle, electron:app.whenReady, electron:new BrowserWindow, electron:new BrowserWindow.loadFile, handler:ipcMain.handle app:total, handler:ipcMain.handle app:license). REA reads the original.`

That is the contract of the product: an unprovable target gets no clean copy. The word rename of this proof is not a test of the second key. The trigger's key 1 does not read the text of the target, so the renamed words changed nothing for it.

## Limit

- The word list comes from the source of `main` at `b32c6b5`. A new word of a later BLA version is not covered.
- The rename is a byte-level replacement with case kept, not a build of BLA with a different vocabulary.
