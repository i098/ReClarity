# V10: a new user, a clean machine, a new agent session

The plan says: "Two install commands, one `rea` command, a real answer. No ReClarity hook in the agent settings. Recorded."

## What was run

- A sandbox of `bwrap` on the host kernel: a new `HOME` (`/home/user`), the host `/home/administrator` hidden, a work folder `/work/proj`, a read-only `/usr`, `/lib`, `/bin` and `/etc`, and read-only Node 26.12.1, Bun 1.4.4 and omp 19.3.0. `network` is the host network (DNS through `/run/systemd/resolve`). The real REA tree is a read-only bind at its host path.
- The clean machine holds no `rea` but the real one: `which -a rea` gives the harness counter and the real `rea` of REA 6.10.1.
- The subject is the V4 build, copied to `/work/proj/target`: sha256 `860a2a2ab19cf8aa…`, and it stays equal after every step.
- Command 1: `npx -y skills@latest add i098/ReClarity --skill anti-bla -a claude-code -y`. Command 2: `bun .claude/skills/anti-bla/scripts/install.ts`.
- Then `rea analyze-javascript-application /work/proj/target`.
- Then `cd .claude/skills/anti-bla && bun install` (the dependency line of `docs/usage.md`), then the same `rea` command again.
- Then an agent session of omp 19.3.0 with `anthropic/claude-haiku-5-5`, thinking off, in `/work/proj`. The prompt names the folder and the `rea` command, and it does not name ReClarity.

## Result

| Step | Result |
| --- | --- |
| Clean machine | `node` 26.12.1, `bun` 1.4.4, `omp` 19.3.0, `rea` 6.10.1. No other `rea` |
| Command 1 | exit 0, `Installed 1 skill`, `anti-bla` copied to `.claude/skills/anti-bla` with `SKILL.md` |
| Command 2 | exit 0, `shim: /home/user/.local/bin/rea (first on PATH)`, `mcp: no REA MCP registration found (run rea setup, then this command again)` |
| `rea` on the target | exit 0, 1 REA call, 94,155,321 B, line `[reclarity] limited-real: REA status limited (alias-selections, primitive-bytes, primitive-candidates); the target is not proven hardened, so nothing was changed` |
| `bun install` of the skill | exit 0, `+ acorn@8.19.0`, 1 package |
| `rea` again | exit 0, 1 REA call, 94,155,321 B, the same line. The dependency install changed nothing |
| Agent session | one `rea` call, exit 0, a real answer (see below). Session file of 116,244 B at `.omp/agent/sessions/--work-proj--/` |
| Agent settings before the session | `HOME` holds `.config/reclarity/install.json` and `.local/bin/rea` only. No `.claude`, no `settings.json`, no `mcp.json`, no hook |
| Agent settings after the session | only omp's own files (`.omp/agent/*.db`, `.omp/logs`, `.omp/run`). `grep -ril reclarity` over `~/.omp` and `~/.claude` finds no file |
| Target hash | equal at the start, after the two `rea` runs and after the session |

The answer of the agent, in short: the target is an Electron app; it lists the endpoints of `src/main.js` and `src/lib.js`, an embedded source map, `coverage.status: partial` with `truncated: true`, the budgets `alias_selections` 512, `primitive_candidates` 256 and `primitive_bytes` 1048576, `routes: []`, and the `[reclarity] limited-real` line on stderr. It said that the names of the endpoints suggest an enclave and HSM client, and it marked that as its own reading. The session is a real answer to a real question.

## Verdict

Pass. The user needs two install commands, the `rea` command works, and the agent gives a real answer. ReClarity writes no hook and no agent setting. The whole session is recorded.

## Limit 1: the sandbox has no nested sandbox, so the verdict is `limited-real`

On the host (V4) the same build gives `hardened` with a clean copy. Inside the V10 sandbox it gives `limited-real`, the same bytes of REA and no clean copy. `decide.ts:333` explains it: without a bwrap sandbox the run proof is skipped (`key 2 off: this host has no sandbox (bwrap), so no clean copy can be proven`), and a verdict that needs the proof stays `limited-real`. bwrap cannot nest, so the inner sandbox is absent.

Effect: a clean machine that cannot make user namespaces (a container with seccomp, or a locked-down kernel) gets the safe answer and no clean copy. The install, the answer and the absence of a hook do not depend on the sandbox.

## Limit 2: not a new operating system

The sandbox shares the kernel and the packages of the host. It hides `/home/administrator` and starts from an empty `HOME`, but it is not a fresh installation of an operating system.

## Limit 3: the counter stands in for REA

The clean machine has the real REA and a counting wrapper between the shim and REA. The wrapper replays the bytes unchanged, and it is a plain shell script of the harness.
