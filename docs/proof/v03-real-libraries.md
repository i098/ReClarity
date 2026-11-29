# V3: real libraries

The plan says: "Must not trigger. `clear` for the first, `limited-real` for the others. No clean copy. REA ran 1 time."

## What was run

- One fresh copy of `main` at `b32c6b5` per library, a new `HOME`, the shim first on `PATH`.
- Each subject is a folder of two files: the library's main file and its `package.json`.
- The libraries come from a real `node_modules` tree: `@babel/parser` 8.1.3, `lodash` 4.18.1, `pdfjs-dist` 6.5.438, `three` 0.187.0.
- Command: `rea analyze-javascript-application <folder>`.
- The counting wrapper recorded the calls. `decide()` ran offline on the recorded result, and its clean copy went to a work folder that was not given to REA.

## Result

| Library | File and bytes | Verdict | REA calls | Exit | Seconds | Stdout bytes | REA status | Line of ReClarity |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `@babel/parser` 8.1.3 | `lib/index.js`, 507,912 | `clear` | 1 | 0 | 38.4 | 48,493,251 | 1 source `complete` | none |
| `lodash` 4.18.1 | `lodash.js`, 545,945 | `limited-real` | 1 | 0 | 124.0 | 44,983,587 | 1 source `limited` (`alias-selections`) | `limited-real: REA status limited (alias-selections); …` |
| `pdfjs-dist` 6.5.438 | `build/pdf.mjs`, 891,540 | `limited-real` | 1 | 0 | 41.8 | 49,402,076 | 1 source `limited` (`alias-selections`) | the same line |
| `three` 0.187.0 | `build/three.module.js`, 658,900 | `limited-real` | 1 | 0 | 34.6 | 57,298,656 | 1 source `limited` (`alias-selections`) | the same line |

- No clean copy went to REA in any of the four runs. The target folder hash did not change. The temp folder was empty after each run.

## Notes of `decide()`

- `@babel/parser`: `key 1 off: the result of REA shows no limit. REA reads the original, and there is no clean copy.`
- `lodash`: `key 2 off: the clean copy lost no bytes and no entries (545982 B in 2 files, as the original), so the cause of the limit is not proven. REA reads the original.`
- `pdfjs-dist`: the same note with `891572 B in 2 files`.
- `three`: `key 2 off: the original does not run in the sandbox (it exited with 1), so no clean copy can be proven. REA reads the original.`
- The limit note names the setting that raises the budget: `semantic_precision.alias_selections`, default 512, `--semantic-precision '{"alias_selections":N}'` on the CLI and `semantic_precision.alias_selections` on MCP. REA 6.10.1 has no `REA_*` variable for it.

## Verdict

Pass. The plan asks for `clear` on the first library and `limited-real` on the other three, one REA run each, and no clean copy.

## Limit

- One run per library. `lodash` took 124 s on a host at load average about 100 on 96 cores.
- The libraries are copied from one `node_modules` tree. The versions are pinned in the table.
