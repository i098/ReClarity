# ReClarity: anti-BLA toolkit for REA

[![Featured in Awesome REA](https://img.shields.io/badge/Featured%20in-Awesome%20REA-4f46e5?style=flat-square)](https://github.com/AIshihzong/awesome-reverse-engineer-anything)
[![License: MIT](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](LICENSE)

[English](README.md) | [العربية](README.ar.md) | [中文](README.zh.md) | [Français](README.fr.md) | [Русский](README.ru.md) | [Español](README.es.md)

ReClarity is an **anti-BLA** toolkit. [BLA](https://github.com/qybaihe/bla) (Blind LLM Agents) hardens a build with decoy code, fixed-limit floods and clean-looking shadow logic so that the AI reverse-engineering agent [REA](https://github.com/morluto/rea) fails. BLA must keep program behavior the same, so ReClarity cleans the BLA decoys from a copy and checks the copy by running it before REA reads it.

**Agents:** follow [setup.md](setup.md) for exact setup steps from a clean machine.

## Install

Needs [Bun](https://bun.sh) and [REA](https://github.com/morluto/rea) on `PATH` (`npm install --global rea-agents`). Run from your project root:

```bash
npx skills add i098/ReClarity --skill anti-bla -a universal -y
bun .agents/skills/anti-bla/scripts/install.ts
```

The second command puts a `rea` shim before the real REA on `PATH` and wraps the MCP launchers of REA. It needs no agent and no hook. When no `PATH` folder before REA is writable, it adds one marked `PATH` line to your shell profiles, so every new shell runs ReClarity when REA runs. `RECLARITY=off` gives plain REA. Other agents, hooks, `--check` and `--remove`: [docs/install.md](docs/install.md).

## Run

```bash
rea analyze-javascript-application app.asar
```

Replace `app.asar` with your build. The shim runs the real REA once for this command; every other `rea` command is plain REA. When REA hits a limit, one `[reclarity]` line on stderr names the verdict. Without the shim, run the manual `run.ts` command in [docs/usage.md](docs/usage.md#run).

## What to expect

- **Clean build:** REA reads the original once. No clean copy (`clear`).
- **Large real build:** REA refuses, for example on an ASAR header over its limit. No clean copy, and the `[reclarity]` line names the REA setting that raises the limit (`limited-real`).
- **BLA build:** ReClarity cleans a copy and runs the original and the copy in a sandbox. REA reads the copy when it lost bytes or entries and behaves like the original (`hardened`).

The fourth verdict, `sealed`, and the full table are in [docs/usage.md](docs/usage.md#verdicts-of-runts).

## ReClarity and LASIK

BLA 3.7.0, 10 seeds per type, pass = same output as the unhardened app (95% Wilson interval):

| Type | ReClarity | LASIK |
| --- | --- | --- |
| JS: CommonJS, ES module, balanced, self-seal, sidecar, directives + weave | 10/10 each (72–100%) | 0/10 each (0–28%) |
| ASAR | 10/10 (72–100%) | 0/10 (0–28%) |
| Python source, SQLite | 10/10 each (72–100%) | 10/10 each (72–100%) |

Formats on BLA 3.7.0, 10 runs each. `restored` means the output is byte-for-byte equal to the unhardened file. `changed` means bytes were removed but the original did not come back. `unchanged` means the output is the hardened input. Each format gave the same result in all 10 runs.

| Format | ReClarity | LASIK | Pass means |
| --- | --- | --- | --- |
| GGUF | 10/10 restored | 0/10 changed | output equals the unhardened file byte for byte |
| safetensors | 10/10 restored | 10/10 restored | output equals the unhardened file byte for byte |
| BEAM | 10/10 restored | 10/10 restored | output equals the unhardened file byte for byte |
| EVM | 0/10 changed (1 byte longer) | 10/10 restored | output equals the unhardened file byte for byte |
| WASM | 0/10 changed | 0/10 changed | output equals the unhardened file byte for byte |
| SQLite (single file) | 0/10 changed | 0/10 changed | output equals the unhardened file byte for byte |
| `.pyc` 3.7 | 0/10 changed | 0/10 unchanged | output equals the unhardened file byte for byte |
| `.pyc` 3.12 | 0/10 changed | 0/10 unchanged | output equals the unhardened file byte for byte |
| `.pyc` 3.14 | 0/10 changed | 0/10 unchanged | output equals the unhardened file byte for byte |
| PCAP | 0/10 changed | 0/10 unchanged | output equals the unhardened file byte for byte |
| Go ELF | 0/10 changed | 0/10 unchanged | output equals the unhardened file byte for byte |
| Flutter `.so` | 0/10 changed | 0/10 unchanged | output equals the unhardened file byte for byte |
| Python source (no coverage) | 0/10 unchanged | 0/10 unchanged | output equals the unhardened file byte for byte |

Method, per-format table and limits: [docs/bla-3.7.0-results.md](docs/bla-3.7.0-results.md).

![ReClarity and LASIK on BLA 3.7.0, 10 seeds per type: of 60 JS builds, LASIK gives 0 correct copies and ReClarity 60; of 30 release files, LASIK gives 20 and ReClarity 30](docs/lasik-vs-reclarity.svg)

Tables, method and limits: [docs/measured-comparison.md](docs/measured-comparison.md).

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
