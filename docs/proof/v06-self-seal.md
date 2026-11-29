# V6: BLA `--self-seal`

The plan says: "Verdict `sealed`. Nothing folded."
The measurement gives `sealed` on all four fixtures, and it shows a conflict with the CHANGELOG of `main`. That conflict is finding F2.

## What was run

- A fresh copy of `main` at `b32c6b5`, a new `HOME`, the shim first on `PATH`.
- Four fixtures of the scout samples of issue #63, built with BLA 3.6.1 and packed flat with a `package.json`: `cjs-seal`, `esm-seal`, `cjs-seal-sidecar`, `esm-seal-sidecar`. Each holds 3 files and about 358 KB. The entry files are byte-equal to the `san/` files of the stage dirs of #86 (`new-cjs-seal/san`, and the same for the other three; `cjs-seal` also equals `base-cjs-seal/san`).
- Command: `rea analyze-javascript-application <folder>`.
- Extra checks on each fixture:
  1. Run the original with `node`: `[11,30,77,10989] 11110`.
  2. Run the copy that `decide()` kept, with `node`.
  3. Add one newline to the end of every JS file of a copy, then run it.

## Result

| Fixture | Verdict | REA calls | Exit | Seconds | Stdout bytes | `readView` | Bytes before to after | Fold: tests, branches, declarations | Line of ReClarity |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `cjs-seal` | `sealed` | 1 | 0 | 96.0 | 89,181,197 | true | 358,266 to 288,380 | 163, 280, 0 | `sealed: the program checks its own bytes, so nothing was changed …` |
| `esm-seal` | `sealed` | 1 | 0 | 58.6 | 87,693,386 | true | 356,262 to 288,465 | 161, 280, 0 | the same line |
| `cjs-seal-sidecar` | `sealed` | 1 | 0 | 155.8 | 89,626,110 | true | 359,601 to 288,390 | 163, 280, 0 | the same line |
| `esm-seal-sidecar` | `sealed` | 1 | 0 | 53.0 | 88,162,186 | true | 358,295 to 289,164 | 161, 280, 0 | the same line |

- Each call: exit 0, 2 sources `limited` (`alias-selections`, `primitive-bytes`, `primitive-candidates`). The line names that status in brackets.
- The original folder hash did not change. The temp folder was empty after each call.
- Original and copy both print `[11,30,77,10989] 11110`, on all four fixtures.
- The newline probe breaks all four with `Error: integrity check failed`. The build checks its own bytes, which is the cause of the verdict.

## Verdict

- Against the plan: pass. The verdict is `sealed` on all four fixtures, REA runs once and reads the copy as a read view.
- Against the CHANGELOG of `main`: fail. See finding F2.

## Finding F2: `main` says four of four give `hardened`, the code gives `sealed`

The CHANGELOG entry `Fixed (seal checks cut, refs #86)` says: "Measured with BLA 3.6.1 … four of four give `hardened`, with the output of the plain app, the hardened app and the clean copy equal."

On `main` at `b32c6b5` the same four fixtures give `sealed`. A probe of `cleanCopy()` explains why:

- The seal cut runs: `sealChecksCut` is 1 or 2 per JS file in all four fixtures.
- `foldPath()` still sets `readView: true`, because its test is `sealedFiles(copy, SEAL_MARKER) > 0`. The cut removes the call of the seal function, not the `throw new Error("integrity check failed")` inside it, so the marker stays in the copy.
- `decide()` returns early at `if (seal && c.fold.readView) return sealedView(seal)`. It never runs the proof of the copy, which would pass: the copy runs and prints the same output as the original.

Effect: the product of #86 is not reached. A self-sealed build stays a read view even when the cut works and the copy can be proven. The text test of `foldPath` decides, not the run proof.

The fix belongs to the worker of `fold-js.ts` and `decide.ts`: a copy whose seal checks are cut must go to the run proof, and a copy that fails the proof must stay a read view.

## Limit

- Four fixtures of one BLA version (3.6.1), one seed.
- The plan's V6 line and the CHANGELOG disagree. This proof records both facts and does not decide the contract.

## Fix check (2026-11-29, refs #103)

Cause: after the cut, each JS file of the copy keeps the dead seal functions with the text `integrity check failed` (on `cjs-seal`: 2 such declarations and 14 such texts per file, with 0 calls). `foldPath()` read that text and set `readView: true`, and `decide()` returned `sealed` before the run of the copy.

Fix: `FoldReport.readView` is `true` only for a copy folded with `cutSeal` off. `decide()` gives the copy with the cut to the proof by a run. The copy that runs with the output of the original is `hardened`. A copy that fails is folded again with the cut off and is `sealed` with a read view.

The four fixtures ran again with the three extra checks above, on `main` at `1bbd26d` and on the fix, with REA 6.10.1 and one `run.ts` call per row.

| Fixture | Before | REA calls | After | REA calls | Bytes before to after | `readView` after |
| --- | --- | --- | --- | --- | --- | --- |
| `cjs-seal` | `sealed` | 1 | `hardened` | 2 | 358,266 to 288,380 | false |
| `esm-seal` | `sealed` | 1 | `hardened` | 2 | 356,262 to 288,465 | false |
| `cjs-seal-sidecar` | `sealed` | 1 | `hardened` | 2 | 359,601 to 288,390 | false |
| `esm-seal-sidecar` | `sealed` | 1 | `hardened` | 2 | 358,295 to 289,164 | false |

- The bytes are the same before and after the fix. After the fix, the second call of REA reads the copy.
- Original and copy both print `[11,30,77,10989] 11110` with exit 0, on all four fixtures.
- The newline probe breaks each original with exit 1: `integrity check failed` on three fixtures, and the check for `integrity binding mismatch` on `cjs-seal-sidecar`.
- Each fixture is byte-equal to the scout files after all runs.
- A seal check in a shape that `lib/seal.ts` does not cut still gives `sealed` with a read view (`decide.test.ts`, "a self-seal check in a shape the cut does not reach").
