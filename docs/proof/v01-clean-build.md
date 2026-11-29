# V1: a clean small build

## What was run

- A fresh copy of `main` at `b32c6b5`, in a new `HOME`, with a new `PATH` folder before the real `rea` (REA 6.10.1).
- `bun skills/anti-bla/scripts/install.ts` put the shim at the front of `PATH`.
- Subject A is a plain shop seed: `package.json` (55 B), `src/index.html` (253 B), `src/lib.js` (1,825 B) and `src/main.js` (579 B).
- Subject B is the release fixture of the repository (`docs/benchmark/fixtures/release`: one ASAR, one sqlite file, one `.py` file).
- Command: `rea analyze-javascript-application <subject>`.
- The shim ran the real REA behind a counting wrapper. The wrapper records the arguments, the stdout, the stderr and the exit code of each call, and replays them unchanged.
- Reference: the same command with the real `rea` directly (no shim on `PATH`). The bytes of the two outputs were compared.

## Result

| Subject | Verdict | REA calls | Exit | Seconds | Stdout bytes | Same bytes as plain REA | REA sources | Line of ReClarity |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| plain shop seed | `clear` | 1 | 0 | 25.3 | 1,002,709 | yes, sha256 `a4392d70…` | 2, both `complete` | none |
| release fixture | `clear` | 1 | 0 | 13.7 | 1,031,916 | yes | 2, both `complete` (`app.asar/src/lib.js`, `app.asar/src/main.js`) | none |

- `rea --version`: exit 0, 7 B, one REA call, no line.
- No work folder. The temp folder of the shim held only `reclarity-rea-*/rea-1.stdout` during the call, and nothing after it.
- `decide()` notes: `key 1 off: the result of REA shows no limit. REA reads the original, and there is no clean copy.`

## Verdict

Pass. The plan asks for `clear`, one REA run, no work folder and the same exit code.

## Limit

- One run per subject. The seconds of the release fixture come from a host at load average about 100 on 96 cores.
- The comparison uses the bytes of one output of each kind. REA's JSON and toon formats are stable in 6.10.1 but not guaranteed across versions.
