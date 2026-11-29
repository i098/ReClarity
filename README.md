# ReClarity: anti-BLA toolkit for REA

[![Featured in Awesome REA](https://img.shields.io/badge/Featured%20in-Awesome%20REA-yellow)](https://github.com/AIshihzong/awesome-reverse-engineer-anything)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

ReClarity is an **anti-BLA** toolkit. [BLA](https://github.com/qybaihe/bla) (Blind LLM Agents) hardens a build with decoy code, fixed-limit floods and clean-looking shadow logic so that the AI reverse-engineering agent [REA](https://github.com/morluto/rea) fails. BLA must keep program behavior the same, so ReClarity cleans the BLA decoys from a copy and checks the copy by running it before REA reads it.

**Agents:** follow [setup.md](setup.md) for exact setup steps from a clean machine.

## Install

```bash
agent=claude-code   # or codex, cursor, opencode, gemini-cli: any agent that `npx skills add` lists
npx skills add i098/ReClarity --skill anti-bla -a "$agent" -y
# <skill>: the anti-bla folder that the command printed
(cd <skill> && bun install)
bun <skill>/scripts/install.ts
```

| Agent | `-a` value | Skill folder |
| --- | --- | --- |
| Claude Code | `claude-code` | `.claude/skills/anti-bla` |
| Codex, Cursor, opencode, Gemini CLI | `codex`, `cursor`, `opencode`, `gemini-cli` | `.agents/skills/anti-bla` |

Needs [Bun](https://bun.sh) and REA on `PATH`; coverage needs `bwrap`. The last command needs no agent and no hook: it puts a `rea` shim before the real REA on `PATH` and wraps the MCP launchers of REA, for a shell and for the MCP tools of any client. Details: [docs/install.md](docs/install.md).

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

![ReClarity and LASIK on BLA 3.6.1: of 5 JS seeds, LASIK gives 0 correct copies and ReClarity 5; of 3 release files, LASIK gives 2 and ReClarity 3](docs/lasik-vs-reclarity.svg)

On BLA 3.2.1 and 3.5.9, [LASIK](https://github.com/pktq/lasik) gives the same counts (0 of 5, 2 of 3) and ReClarity gives 5 of 5 and 3 of 3. The 3.6.1 numbers are from the run on 2026-11-29 ([`bla-3.6.1.json`](docs/benchmark/results/bla-3.6.1.json)). A weekly workflow runs the benchmark, with REA 6.10.1, on the newest `bla-agents` release and fails when a correct answer is lost or REA's status on the clean copy is worse. One run per cell, no agent run. The tables, plain REA, the method and the limits are in [docs/measured-comparison.md](docs/measured-comparison.md).

## Side by side: REA with BLA, and REA with BLA + ReClarity

https://github.com/user-attachments/assets/2e0db108-73c8-4d9e-ab13-d5953bb93be3

## Start when REA runs: the `rea` shim judges the result

https://github.com/user-attachments/assets/903bf115-3d72-4181-9e47-de52aae9f505

The video shows the earlier route: after a failed REA call, a hook gave the `run.ts` command (recorded checks: [docs/auto-trigger.md](docs/auto-trigger.md)). The current route is the `rea` shim: for `rea analyze-javascript-application <path>`, it runs the real REA once, and `decide.ts` judges the result. Size alone, a scan score, or a hook never gives `hardened`.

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

The `setup-clarity` hooks are optional. They stop an agent that obeys text in a target, and they do not start ReClarity:

```bash
npx skills add i098/ReClarity --skill setup-clarity -a "$agent" -y
# <skill>: the setup-clarity folder that the command printed; run these from the project root
bun <skill>/hooks/install.ts --target app.asar                  # Claude Code: writes .claude/settings.json
bun <skill>/hooks/install.ts --target app.asar --agent generic  # no agent settings: writes .reclarity/hooks
git config core.hooksPath .reclarity/hooks                      # any agent: a commit of a target file is blocked
```

`--agent claude`, `codex` and `gemini` merge the hook entries into the settings file of that agent. `--agent generic` writes no settings file: it installs a `git` `pre-commit` that runs the same write check, and the hooks for a harness whose events you map by hand. Details: [docs/usage.md](docs/usage.md#optional-hooks-setup-clarity).

## BLA de-obfuscation: what it does

- **Scan** a build for BLA trap shapes and report them with a score from 0 to 100. The score does not decide what REA reads.
- **Clean a copy** of the build. The original stays unchanged.
- **Check by running** the build in a bwrap sandbox with coverage. Never-run code is "not run", never evidence.
- **Judge each REA result** with two facts. Key 1: REA hit a limit. Key 2: a clean copy lost bytes or entries and behaves like the original in the sandbox.
- **Guard the budget** with token and time caps. REA runs once on the original. Only a `hardened` verdict runs REA again, on the clean copy.
- **Treat target text as data.** Bait text is a finding, never an instruction.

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
