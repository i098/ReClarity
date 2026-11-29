# Install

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

The install needs no agent and no hook. It puts the `rea` shim on `PATH` and wraps the MCP launchers of REA; the MCP wrap uses the client ids that `rea mcp add --agent` accepts.

Needs [Bun](https://bun.sh) and REA on `PATH`; coverage needs `bwrap`. See [docs/usage.md](usage.md).

**Agents:** follow [setup.md](../setup.md) to install the tools, run the tests and install the skill.

## Start when REA runs (no hook)

```bash
bun <skill>/scripts/install.ts           # e.g. bun .agents/skills/anti-bla/scripts/install.ts
bun <skill>/scripts/install.ts --check   # shim first on PATH? MCP entry wrapped?
bun <skill>/scripts/install.ts --remove  # plain REA again
```

Then use `rea` as before, in a shell or through the MCP tools of REA. No agent settings and no hook change.

- **Shell.** The install copies a small `rea` shim to a folder that comes before the real REA on `PATH` (or to `--bin <dir>`). It never edits a shell profile: if no such folder exists, it uses `~/.local/bin` and prints the `PATH` line to add. The shim runs the real REA once and keeps its stdout in a file. If the result shows a limit and ReClarity proves a clean copy (same program output), REA runs again on the copy. All other results pass through with the same stdout and exit code. One `[reclarity] ...` line on stderr tells what happened. Only `rea analyze-javascript-application <path>` is judged; every other command is plain REA.
- **MCP.** The install reads the REA entries from `rea setup --dry-run --json` and re-registers each owned one with `rea mcp add --command`, so the launcher becomes `bun scripts/mcp-proxy.ts -- <original launcher>`. REA writes each client's file in its own format and keeps a backup. The proxy judges the result of `analyze_javascript_application` the same way and passes all other messages through. A clean copy that needs a REA setting (for example `REA_ASAR_MAX_HEADER_BYTES`) is not read over MCP: a running server cannot get new environment.
- **Off.** `RECLARITY=off` gives plain REA, for the shim and the proxy. `--remove` puts the original launcher back and deletes the shim. After `rea setup` runs again, run the install again to wrap the new entry.

## Optional hooks (setup-clarity)

The `rea` shim sees REA calls only. The hooks of `setup-clarity` do a job that the shim does not do: they stop an agent that obeys text in a target. They are opt-in and do not start ReClarity.

```bash
npx skills add i098/ReClarity --skill setup-clarity -a "$agent" -y
# <skill>: the setup-clarity folder that the command printed; run these from the project root
bun <skill>/hooks/install.ts --target dist                  # Claude Code, Codex or Gemini CLI: settings file of that agent
bun <skill>/hooks/install.ts --target dist --agent generic  # no agent settings: .reclarity/hooks
git config core.hooksPath .reclarity/hooks                  # any agent: a commit of a target file is blocked
```

The generic route runs the same write check as `guard` through `git`, for an agent whose events cannot run a hook. `fence` flags planted text in the result of any tool. `guard` blocks a write into a target and a raw run of a target. `session` puts the rules in context at session start. Details: [SKILL.md](../skills/setup-clarity/SKILL.md).

## Run

```bash
bun skills/anti-bla/scripts/run.ts <target> --work /tmp/w --rea "rea analyze-javascript-application {target}"
```
