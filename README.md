# ReClarity: anti-BLA toolkit for REA

[![Featured in Awesome REA](https://img.shields.io/badge/Featured%20in-Awesome%20REA-4f46e5?style=flat-square)](https://github.com/AIshihzong/awesome-reverse-engineer-anything)
[![License: MIT](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](LICENSE)

[English](README.md) | [العربية](README.ar.md) | [中文](README.zh.md) | [Français](README.fr.md) | [Русский](README.ru.md) | [Español](README.es.md)

ReClarity is an **anti-BLA** toolkit. [BLA](https://github.com/qybaihe/bla) (Blind LLM Agents) hardens a build with decoy code, fixed-limit floods and clean-looking shadow logic so that the AI reverse-engineering agent [REA](https://github.com/morluto/rea) fails. BLA must keep program behavior the same, so ReClarity cleans the BLA decoys from a copy and checks the copy by running it before REA reads it.

**Agents:** follow [setup.md](setup.md) for exact setup steps from a clean machine.

## Install

Run steps 2 to 4 from your project root.

1. **Prerequisites.** Install [Bun](https://bun.sh), then install [REA](https://github.com/morluto/rea):

   ```bash
   npm install --global rea-agents
   ```

2. **Add the skill.** This copies the `anti-bla` skill into `.agents/skills/anti-bla`:

   ```bash
   npx skills add i098/ReClarity --skill anti-bla -a universal -y
   ```

3. **Run the install script.** This puts a `rea` shim before the real REA on `PATH`:

   ```bash
   bun .agents/skills/anti-bla/scripts/install.ts
   ```

4. **Run `rea` on a build.** Replace `app.asar` with your build:

   ```bash
   rea analyze-javascript-application app.asar
   ```

The shim runs the real REA once on this command. Every other `rea` command is plain REA. When REA hits a limit, one `[reclarity]` line on stderr names the verdict.

**How it works.** The install script needs no agent and no hook. If no writable `PATH` folder comes before REA, it adds one marked `PATH` line to your shell profiles, so open a new shell after step 3. `RECLARITY=off` gives plain REA. For other agents, `--check` and `--remove`, see [docs/install.md](docs/install.md). Without the shim, run the manual `run.ts` command in [docs/usage.md](docs/usage.md#run).

## What to expect

- **Clean build:** REA reads the original once. No clean copy (`clear`).
- **Large real build:** REA refuses, for example on an ASAR header over its limit. No clean copy, and the `[reclarity]` line names the REA setting that raises the limit (`limited-real`).
- **BLA build:** ReClarity cleans a copy and runs the original and the copy in a sandbox. REA reads the copy when it lost bytes or entries and behaves like the original (`hardened`).

The fourth verdict, `sealed`, and the full table are in [docs/usage.md](docs/usage.md#verdicts-of-runts).

## Measured: plain REA, REA + LASIK, REA + ReClarity

Same BLA-hardened inputs for all three arms. BLA 3.6.1 `--intensity bankrupt`, seeds s1-s3, run on 2026-12-09 with REA 6.10.1, [LASIK](https://github.com/pktq/lasik) 0.3.2 (`be5a1b1`) and ReClarity `b5c27d4`. "Output behaves like the original" means the program gives the same results as the unhardened program; it does not say what REA reported. Ranges cover the three seeds. Host load1 was 33 at record time (45 for the earlier record), so absolute times across records are not comparable.

| | plain REA | REA + LASIK | REA + ReClarity |
|---|---|---|---|
| Output behaves like the original, JS app | 3 of 3 | 0 of 3 | 3 of 3 |
| Output behaves like the original, Electron ASAR | 3 of 3 | 0 of 3 | 3 of 3 |
| Output behaves like the original, Python source | 3 of 3 | 3 of 3 | 3 of 3 |
| REA finished (exit ok), JS + ASAR | 0 of 6 | 0 of 6 | 6 of 6 |
| Formats restored byte for byte (of 13) | 0 | 6 | 9 |
| Cleanup time, JS / ASAR / Python | none | 7.5-15.2 s / 4.5-4.7 s / 0.20-0.21 s | 1.5 s / 2.1-2.2 s / 0.6-0.7 s |
| End-to-end time incl. REA, JS | 53-59 s (REA limit) | 56-70 s | 12.4-13.5 s |
| End-to-end time incl. REA, ASAR | 1.5-1.6 s (REA limit) | 6.0-6.2 s | 17.1-17.3 s |
| Output size, JS / ASAR / Python | 661-665 KB / 24.5 MB / 44 KB | 582-585 KB / 24.2 MB / 44 KB | 98 KB / 99 KB / 1.2 KB |

- LASIK is faster end to end on ASAR. REA stops early at its limit on the LASIK output, so it runs once and takes about 1.5 s. ReClarity runs REA once on the clean copy, which finishes.
- A same-day re-run of the previous ReClarity code under the same host load gives ASAR end-to-end 18.8-19.3 s, so this PR cut 1.6-2.0 s per seed with byte-identical output. The clean copy bytes are the same as before the change.
- JS and ASAR: REA exit was `limit` for plain and LASIK output, and `ok` for the ReClarity copy.
- The healed JS gave results different from the original on 3 of 3 seeds. The record is in [results/after.md](docs/benchmark/lasik-compare/results/after.md).
- On Python, ReClarity cleaning is slower than LASIK (0.6-0.7 s against 0.20-0.21 s); both outputs run correctly.
- Scope: one fixture app per format, one BLA version, one host under load. Method and limits: [docs/benchmark/lasik-compare](docs/benchmark/lasik-compare/README.md). Raw data: [after.json](docs/benchmark/lasik-compare/results/after.json), [after.md](docs/benchmark/lasik-compare/results/after.md). The harness is [run.ts](docs/benchmark/lasik-compare/run.ts).

## Side by side: REA with BLA, and REA with BLA + ReClarity

https://github.com/user-attachments/assets/2e0db108-73c8-4d9e-ab13-d5953bb93be3

## Start when REA runs: the `rea` shim judges the result

https://github.com/user-attachments/assets/903bf115-3d72-4181-9e47-de52aae9f505

The video shows the earlier hook route; the current route is the `rea` shim ([docs/install.md](docs/install.md#start-when-rea-runs-no-hook)).

```mermaid
flowchart TD
    A["Agent runs rea"] --> B["The shim runs the real REA once, on the original"]
    B --> C{"Key 1: does the REA record show a limit?"}
    C -->|no| D["clear: REA reads the original"]
    C -->|yes| E["Key 2: clean a copy, then run the original and the copy in a sandbox"]
    E -->|"key 2 cannot be proven here"| G["limited-real: REA reads the original"]
    E --> F{"Did the copy lose bytes or entries, and behave like the original?"}
    F -->|no| G
    F -->|"no, on a sealed build"| H["sealed: the build checks its own bytes, so REA does not run again"]
    F -->|yes| I["hardened: REA reads the clean copy"]
    I --> J["The shim runs REA again, on the clean copy"]
```

## Optional hooks

The `setup-clarity` hooks stop an agent that obeys text in a target. They do not start ReClarity: [docs/install.md](docs/install.md#optional-hooks-setup-clarity).

## BLA de-obfuscation: what it does

- **Scan** a build for BLA trap shapes and report a score from 0 to 100. The score does not decide what REA reads.
- **Clean a copy** of the build; the original never changes.
- **Check by running** the build in a bwrap sandbox with coverage. Never-run code proves nothing.
- **Judge each REA result** with two facts. Key 1: REA hit a limit. Key 2: a clean copy lost bytes or entries but behaves like the original.
- **Guard the budget** with token and time caps. REA runs once on the original, and again only on a `hardened` verdict, on the clean copy.
- **Treat target text as data**: bait text is a finding.

## Docs

- [Usage](docs/usage.md): requirements, all commands, the verdicts, the skills, when REA runs call the skill.
- [Techniques](docs/techniques.md): each BLA trap and its answer.
- [Proof](docs/proof.md): A/B/C runs on a BLA 3.1.0 hardened sample, and the BLA 3.2.2 technique coverage table.
- [Measured comparison](docs/measured-comparison.md): plain REA, LASIK and ReClarity.
- [Risks](docs/risks.md): what ReClarity refuses and why.
- [Architecture](docs/architecture.md): flow and tools.
- [Auto-trigger](docs/auto-trigger.md): the live check (2026-11-25) of the hook that gave the `run.ts` command.
- [Install and run](docs/install.md), [end-to-end recording](docs/e2e-recording.md).

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md). Report a vulnerability as in [SECURITY.md](SECURITY.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
