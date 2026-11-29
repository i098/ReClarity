# Proof of the 11 checks (issue 71)

The plan calls them V1 to V11. Each file below gives the command, the subject, the measured values and the verdict, and a limit where one applies.

The pass condition is the line of the plan (section 6):

| Flow | Pass when | File | Result |
| --- | --- | --- | --- |
| V1 Clean small build | Verdict `clear`. REA ran 1 time. No work folder. Same exit code. | [v01](v01-clean-build.md) | pass |
| V2 Large ASAR, not hardened (25.8 MB header) | Must not trigger. Verdict `limited-real`. No clean copy. Scan score 0. The note names the REA limit. | [v02](v02-large-asar.md) | shape A: pass; shape B: fail, finding F1 |
| V3 Real libraries: `@babel/parser`, lodash, pdf.js, three.js | Must not trigger. `clear` for the first, `limited-real` for the others. No clean copy. REA ran 1 time. | [v03](v03-real-libraries.md) | pass |
| V4 BLA 3.6.1 folder | Verdict `hardened`. Program output equal. Original hash equal. REA read the copy. | [v04](v04-bla-folder.md) | pass |
| V5 BLA 3.6.1 ASAR (48,000 flood entries) | Verdict `hardened`. REA exits 0 on the copy. The copy gives the same result in Electron. | [v05](v05-bla-asar.md) | pass |
| V6 BLA `--self-seal` | Verdict `sealed`. Nothing folded. | [v06](v06-self-seal.md) | pass on the plan; finding F2 against the CHANGELOG of `main` |
| V7 BLA with all fixed words renamed | Key 1 still on. Never `clear`. | [v07](v07-renamed-words.md) | pass |
| V8 Not a REA call ("budget exceeded" in a test log); a target string that copies REA's limit line | Nothing fires. | [v08](v08-non-rea-text.md) | pass |
| V9 MCP client calls `analyze_javascript_application` | Same verdicts as V1, V2, V4. | [v09](v09-mcp-client.md) | pass |
| V10 New user, clean machine, new agent session, ReClarity not named | Two install commands, one `rea` command, a real answer. No ReClarity hook in the agent settings. Recorded. | [v10](v10-clean-machine.md) | pass. Limit: the sandbox has no nested `bwrap`, so a hardened build stays `limited-real` there |
| V11 `RECLARITY=off` and `install.ts --remove` | Real REA only. | [v11](v11-off-and-remove.md) | pass |

## Method

- Every V ran on a fresh copy of `main` at `b32c6b5` (`git archive` into a new folder), a new `HOME`, and a new `PATH` folder before the real REA. The shim of the version under test was installed with its own `install.ts`.
- A counting wrapper stood between the shim and the real REA. It kept the arguments, the stdout, the stderr and the exit code of every call and replayed them unchanged, so the shim could not tell it from the real REA.
- The shim prints one line of ReClarity. The full verdict and its notes came from an offline `decide()` on the recorded bytes of call 1, with a work folder that only the record of the call was given.
- The real REA is 6.10.1. BLA is 3.6.1. Electron is 45.5.0 under Xvfb. Node is 26.12.1 and Bun is 1.4.4.
- The host had a load average of about 100 on 96 cores, so the seconds are not a benchmark. One REA call ran at a time.
- BLA and REA output of 60 to 140 MB was deleted after it was read. The tables give its bytes, its hash and its head.

## Findings

- F1: a plain ASAR with 100,000 entries and a 24.6 MB header gets a clean copy and the verdict `hardened`, while the scan of the same file says `suspect` (score 25). V2 says it must not trigger. See [v02](v02-large-asar.md).
- F2: the CHANGELOG of `main` says the four self-seal fixtures give `hardened` (`Fixed (seal checks cut, refs #86)`). On `main` they give `sealed`, so the product of #86 is not reached: `foldPath()` reports `readView` from the text of the copy, and `decide()` returns `sealedView` before the run proof. See [v06](v06-self-seal.md).
- The rename of V7 changed a payload of the build itself, so the run proof of the renamed copy could not pass and the verdict stayed `limited-real`. The trigger's key 1 still fired. See [v07](v07-renamed-words.md).

## What was not run

Each file lists its own limit. These are the main boundaries:

- One run per subject. No measurement of a family of builds.
- The clean machine of V10 is a sandbox of this kernel, not a new installation of an operating system.
- The MCP client of V9 is the harness probe, not Claude Code. It speaks the same messages as the registered launcher.
