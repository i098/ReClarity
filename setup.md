# Setup (for agents)

Set up ReClarity from a clean Debian or Ubuntu machine. Run each step in order. Stop at the first failure.

## 1. Install the tools

```bash
sudo apt-get update && sudo apt-get install -y curl git unzip bubblewrap python3   # provides bwrap
curl -fsSL https://bun.sh/install | bash && export PATH="$HOME/.bun/bin:$PATH"
bun --version && bwrap --version && python3 --version
```

`bwrap` sandboxes the coverage, runtime-guard and Python build steps. It runs on Linux only. `python3` is only for Python targets.

## 2. Install the dependencies

```bash
git clone https://github.com/i098/ReClarity.git && cd ReClarity
bun install
```

## 3. Run the tests

```bash
bun test --timeout 120000
bun run typecheck
```

Both commands must exit 0. The first coverage and PyInstaller tests build Python venvs in `~/.cache/anti-bla` and need the network once. The long timeout covers that cold-cache build.

## 4. Install the skill

```bash
npx skills add i098/ReClarity --skill anti-bla -a universal -y
bun .agents/skills/anti-bla/scripts/install.ts
```

The second command also runs `bun install` in the skill folder (it pins `acorn`). It needs REA on `PATH`: `npm install --global rea-agents`.

## 5. Check the skill

```bash
bun skills/anti-bla/scripts/scan.ts skills/anti-bla
```

The command prints a score from 0 to 100. See [docs/usage.md](docs/usage.md) for all commands.
