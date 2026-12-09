# Install

Needs [Bun](https://bun.sh) and REA on `PATH` (`npm install --global rea-agents`; REA 6.10.1 and 7.0.0 are checked); coverage needs `bwrap`. Run from your project root:

```bash
npx skills add i098/ReClarity --skill anti-bla -a universal -y
bun .agents/skills/anti-bla/scripts/install.ts
```

`npx skills add` always puts the skill in `.agents/skills/anti-bla`, for every agent. The second command runs `bun install` in that folder when `acorn` is missing, puts the `rea` shim on `PATH` and wraps the MCP launchers of REA. It needs no agent and no hook. The MCP wrap uses the client ids that `rea mcp add --agent` accepts. See [usage.md](usage.md) for the other requirements.

## Agents

An agent that reads skills from another folder gets a link to the same skill. Change `-a`:

| Agent | `-a` value | Extra link |
| --- | --- | --- |
| Claude Code | `claude-code` | `.claude/skills/anti-bla` |
| Codex, Cursor, opencode, Gemini CLI | `codex`, `cursor`, `opencode`, `gemini-cli` | none: they read `.agents/skills` |
| Any other agent that `npx skills add` lists | `universal` | none |

Use one value, or a list such as `-a claude-code codex`. The `install.ts` command is the same for all of them.

**Agents:** follow [setup.md](../setup.md) to install the tools, run the tests and install the skill.

## Start when REA runs (no hook)

```bash
bun .agents/skills/anti-bla/scripts/install.ts           # install (run again after `rea setup`)
bun .agents/skills/anti-bla/scripts/install.ts --check   # shim first on PATH? MCP entry wrapped?
bun .agents/skills/anti-bla/scripts/install.ts --remove  # plain REA again
```

Then use `rea` as before, in a shell or through the MCP tools of REA. No agent settings and no hook change.

**Shell.** The install copies a small `rea` shim to a folder that comes before the real REA on `PATH` (or to `--bin <dir>`). If no such folder is writable, it uses `~/.local/bin` and adds one `PATH` line, marked `# reclarity-shim`, at the end of each shell profile that exists (`~/.bashrc`, `~/.bash_profile`, `~/.zshrc`, `~/.profile`, fish `config.fish`; `~/.bashrc` and `~/.profile` are made when none exists). It prints each file it changed, and a second run changes nothing. A new login or interactive shell then finds the shim first with no manual step. A shell that reads no profile (`bash -c`) does not see the line: put the shim folder on `PATH` there. The shim runs the real REA once and keeps its stdout in a file. If the result shows a limit and ReClarity proves a clean copy (same program output), REA runs again on the copy. All other results pass through with the same stdout and exit code. One `[reclarity] ...` line on stderr tells what happened. Only `rea analyze <path>` and `rea analyze-javascript-application <path>` are judged; every other command is plain REA.
- **MCP.** The install reads the REA entries from `rea setup --dry-run --json` and re-registers each owned one with `rea mcp add --command`, so the launcher becomes `bun scripts/mcp-proxy.ts -- <original launcher>`. REA writes each client's file in its own format and keeps a backup. The proxy judges the result of `analyze_javascript_application` the same way and passes all other messages through. A clean copy that needs a REA setting (for example `REA_ASAR_MAX_HEADER_BYTES`) is not read over MCP: a running server cannot get new environment.
- **Off.** `RECLARITY=off` gives plain REA, for the shim and the proxy. `--remove` puts the original launcher back, deletes the shim and deletes the marked `PATH` lines (an empty profile that the install made stays). After `rea setup` runs again, run the install again to wrap the new entry.

## Optional hooks (setup-clarity)

The `rea` shim sees REA calls only. The hooks of `setup-clarity` do a job that the shim does not do: they stop an agent that obeys text in a target. They are opt-in and do not start ReClarity.

```bash
npx skills add i098/ReClarity --skill setup-clarity -a universal -y
bun .agents/skills/setup-clarity/hooks/install.ts --target dist                  # Claude Code: writes .claude/settings.json
bun .agents/skills/setup-clarity/hooks/install.ts --target dist --agent generic  # no agent settings: .reclarity/hooks
git config core.hooksPath .reclarity/hooks                                       # any agent: a commit of a target file is blocked
```

The generic route runs the same write check as `guard` through `git`, for an agent whose events cannot run a hook. `fence` flags planted text in the result of any tool. `guard` blocks a write into a target and a raw run of a target. `session` puts the rules in context at session start. Details: [SKILL.md](../skills/setup-clarity/SKILL.md).

## Run

```bash
bun .agents/skills/anti-bla/scripts/run.ts <target> --work /tmp/w --rea "rea analyze-javascript-application {target}"
```
