# Install and use

## Requirements

- [Bun](https://bun.sh).
- `bwrap` for the coverage step.
- `python3` on `PATH` for Python targets.
- The first coverage run builds a venv with coverage.py in `~/.cache/anti-bla/pyvenv` (`ANTI_BLA_PYVENV` moves it).
- The first PyInstaller bundle builds a venv with pyinstxtractor-ng in `~/.cache/anti-bla/pyxvenv` (`ANTI_BLA_PYXVENV` moves it).
- Each venv build needs the network once.
- To clean a `.pyc`, put a `python3.X` on `PATH` that matches the file's version.

After `npx skills add i098/ReClarity --skill anti-bla`, run `bun install` in the installed `anti-bla` folder. It pins `acorn`.

For the tests, run `bun install` at the repo root, then `bun test`.

## Run

```bash
bun skills/anti-bla/scripts/scan.ts <target>            # findings and a score 0-100: hints only, reads only
bun skills/anti-bla/scripts/run.ts <target> --work /tmp/w --rea "rea analyze-javascript-application {target}"
bun skills/anti-bla/scripts/run.ts <target> --work /tmp/w --rea "..." --coverage   # plain JS or Python source
bun skills/anti-bla/scripts/runtime-guard.ts <target>   # JS, Electron main or .asar: run with and without inspector signals, report what differs
```

`run.ts` scans, runs REA once on the original under the caps, and reads the result with `decide.ts`. A `hardened` verdict runs REA once more, on the clean copy.

Tools: `bin/rea` (the `rea` shim), `mcp-proxy`, `install`, `decide`, `rea-record`, `scan`, `sanitize`, `fold-js`, `coverage`, `runtime-guard`, `guard`, `run`, `bench`. See [architecture.md](architecture.md). Rules for the agent: [SKILL.md](../skills/anti-bla/SKILL.md).

## Optional hooks (setup-clarity)

```bash
bun skills/setup-clarity/hooks/install.ts --target dist [--agent claude|codex|gemini]
```

Opt-in, by choice. The `rea` shim sees REA calls only. These hooks do a job that the shim does not do. They do not start ReClarity.

Installs `fence` (it flags planted text in the result of any tool), `guard` (it blocks a write into a target and a raw run of a target) and `session` (it puts the rules in context at session start). See [SKILL.md](../skills/setup-clarity/SKILL.md).

## When REA runs call the skill

- A REA capacity error (`budget exceeded`, `conservatively bounded`, ASAR header or index limit, fuse sentinel limit).
- Words such as `enclave`, `attestation`, `TPM`, `vsock` or `hardware-sealed` in findings.
- `.blarc`, `.blarc.json`, `bla.config.json` or `.bla-manifest.json` in the target.

With the `rea` shim installed ([install.md](install.md)), `rea analyze-javascript-application <path>` judges the call by itself. A `[reclarity]` line on stderr names the verdict.
