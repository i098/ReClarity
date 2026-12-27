#!/usr/bin/env bun
// Install ReClarity for REA. No hook and no agent settings are touched.
//   bun install.ts [--bin <dir>]   copy the shim `rea` before the real REA on PATH, wrap the MCP launcher of REA, and run `bun install` in the skill folder when acorn is missing
//   bun install.ts --check         report both; exit 1 when one is missing
//   bun install.ts --remove        take the shim, the wrap and the PATH line away: plain REA again
// The shim goes in a PATH folder that comes before the real REA (or `--bin`). When no such folder is writable, the shim goes to ~/.local/bin
// and one marked PATH line is added to the shell profiles that exist (`.bashrc`, `.bash_profile`, `.zshrc`, `.profile`, fish; `.bashrc` and `.profile` when none), so a new shell runs the shim first.
// A shell that reads no profile (`bash -c`) needs the PATH line itself. `RECLARITY=off` bypasses the shim.
// The MCP launchers come from `rea setup --dry-run --json` (REA's own report) and are changed with `rea mcp add --command`,
// so REA writes each client's file in its own format, with a backup. A wrapped launcher is `bun mcp-proxy.ts -- <original>`.
import { accessSync, chmodSync, constants, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { mcpAgent } from "./lib/mcp-clients.ts";

const SKILL = resolve(import.meta.dir, "..");
const SHIM = join(SKILL, "bin", "rea");
const PROXY = join(SKILL, "scripts", "mcp-proxy.ts");
/** The same mark and state file as bin/rea, which runs as a copy and cannot import this file. */
const MARK = "reclarity-shim";
const STATE = join(homedir(), ".config", "reclarity", "install.json");

const isExe = (file: string): boolean => {
  try {
    accessSync(file, constants.X_OK);
    return statSync(file).isFile();
  } catch {
    return false;
  }
};
const isShim = async (file: string): Promise<boolean> => (await Bun.file(file).slice(0, 512).text()).includes(MARK);
const dirsOnPath = (): string[] => (process.env.PATH ?? "").split(delimiter).map((d) => resolve(d || "."));

/** Every `rea` on PATH, in PATH order. */
async function reasOnPath(): Promise<{ dir: string; file: string; shim: boolean }[]> {
  const found = [];
  for (const dir of dirsOnPath()) {
    const file = join(dir, "rea");
    if (isExe(file)) found.push({ dir, file, shim: await isShim(file) });
  }
  return found;
}

const isDir = (dir: string): boolean => {
  try {
    accessSync(dir, constants.W_OK);
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
};

/** The one line that install.ts adds to a shell profile ends with this mark, so `--remove` finds exactly that line. */
const LINE_MARK = "# reclarity-shim";
const PROFILES = [".bashrc", ".bash_profile", ".zshrc", ".profile", join(".config", "fish", "config.fish")].map((p) => join(homedir(), p));
/** shortcut: a folder name with `"`, `$` or a backtick is not escaped; upgrade when a user installs there. */
const pathLine = (profile: string, dir: string): string => {
  const d = dir === homedir() || dir.startsWith(`${homedir()}/`) ? `$HOME${dir.slice(homedir().length)}` : dir;
  return `${profile.endsWith(".fish") ? `set -gx PATH "${d}" $PATH` : `export PATH="${d}:$PATH"`} ${LINE_MARK}`;
};
/** Put the PATH line at the end of each profile that exists (of a HOME with none, `.bashrc` and `.profile` are made). Returns each file and whether it changed. */
function addPathLine(dir: string): [string, boolean][] {
  const existing = PROFILES.filter(existsSync);
  return (existing.length ? existing : [PROFILES[0]!, PROFILES[3]!]).map((f) => {
    const text = existsSync(f) ? readFileSync(f, "utf8") : "";
    const kept = text.split("\n").filter((l) => !l.endsWith(LINE_MARK)).join("\n");
    const next = `${kept && !kept.endsWith("\n") ? `${kept}\n` : kept}${pathLine(f, dir)}\n`;
    if (next !== text) writeFileSync(f, next);
    return [f, next !== text];
  });
}
/** Delete the marked lines from the profiles. Returns the files that changed. */
function stripPathLines(): string[] {
  return PROFILES.filter((f) => {
    if (!existsSync(f)) return false;
    const lines = readFileSync(f, "utf8").split("\n");
    const kept = lines.filter((l) => !l.endsWith(LINE_MARK));
    if (kept.length === lines.length) return false;
    writeFileSync(f, kept.join("\n"));
    return true;
  });
}

interface Registration {
  client: string;
  command: string[];
  command_identity: string;
}
/** A wrapped launcher is `<bun> <mcp-proxy.ts> -- <original launcher>`. */
const proxied = (r: Registration): boolean => r.command.some((w) => w.endsWith("mcp-proxy.ts"));

/** The MCP registrations that REA reports. REA exits 1 when a registration needs a human; the report is on stdout all the same. */
function registrations(real: string): Registration[] {
  const p = Bun.spawnSync([real, "setup", "--dry-run", "--json"], { stdout: "pipe", stderr: "pipe" });
  const list = JSON.parse(p.stdout.toString())?.doctor?.identity?.registrations;
  if (!Array.isArray(list)) throw new Error("the report of `rea setup --dry-run --json` has no registrations");
  return list;
}

/** One launcher word for `rea mcp add --command`: bare when it is plain, else single-quoted. */
const word = (w: string): string => (/^[\w@%+=:,./-]+$/.test(w) ? w : `'${w.replaceAll("'", `'"'"'`)}'`);

/**
 * Register `command` for `client` through REA. Returns the error text, or `undefined` on success.
 * The setup report and `rea mcp add --agent` name the same client differently (`claude_code` and `claude-code`);
 * `MCP_AGENTS` holds the pairs of REA 6.10.1. The raw name is a last try, for a client the map does not know.
 */
function mcpAdd(real: string, client: string, command: string[]): string | undefined {
  let why = "";
  for (const id of new Set([mcpAgent(client), client])) {
    const p = Bun.spawnSync([real, "mcp", "add", "--agent", id, "--command", command.map(word).join(" ")], { stdout: "pipe", stderr: "pipe" });
    if (p.exitCode === 0) return undefined;
    why = `${p.stderr.toString()}${p.stdout.toString()}`.trim().slice(0, 300);
  }
  return why;
}

const out: string[] = [];
const say = (line: string): void => void out.push(line);
const fail = (why: string): never => {
  console.error(why);
  process.exit(1);
};

const args = process.argv.slice(2);
const mode = args.includes("--check") ? "check" : args.includes("--remove") ? "remove" : "install";
const binArg = args.includes("--bin") ? resolve(args[args.indexOf("--bin") + 1] ?? fail("--bin needs a folder")) : undefined;
const found = await reasOnPath();
const real = found.find((f) => !f.shim)?.file;
if (!real) fail("No REA on PATH. Install REA first; ReClarity runs the real `rea` behind its shim.");
let state: { skill?: string; shim?: string } = {};
try {
  state = JSON.parse(readFileSync(STATE, "utf8"));
} catch {
  /* not installed */
}
let ok = true;

// 1. the shim
if (mode === "install") {
  const dirs = dirsOnPath();
  const realAt = dirs.indexOf(dirname(real!));
  const early = dirs.slice(0, realAt);
  const shimDir = binArg ?? found.find((f) => f.shim && early.includes(f.dir))?.dir ?? early.find(isDir) ?? join(homedir(), ".local", "bin");
  const dest = join(shimDir, "rea");
  if (existsSync(dest) && !(await isShim(dest))) fail(`${dest} exists and is not a ReClarity shim, so it was left alone. Choose another folder with --bin.`);
  mkdirSync(shimDir, { recursive: true });
  copyFileSync(SHIM, dest);
  chmodSync(dest, 0o755);
  mkdirSync(dirname(STATE), { recursive: true });
  writeFileSync(STATE, `${JSON.stringify({ skill: SKILL, shim: dest }, null, 2)}\n`);
  state = { skill: SKILL, shim: dest };
  // a shim folder that is not before the real REA on PATH gets one marked PATH line in the shell profiles, so a new shell starts ReClarity with no manual step
  if (early.includes(resolve(shimDir))) for (const f of stripPathLines()) say(`profile: PATH line removed from ${f}`);
  else for (const [f, changed] of addPathLine(resolve(shimDir))) say(`profile: PATH line ${changed ? "added to" : "already in"} ${f}`);
}
if (mode !== "remove") {
  const dest = state.shim;
  const now = await reasOnPath();
  const first = !!dest && resolve(now[0]?.file ?? "") === resolve(dest);
  const profiled = dest ? PROFILES.filter((f) => existsSync(f) && readFileSync(f, "utf8").split("\n").includes(pathLine(f, dirname(dest)))) : [];
  if (!dest || !existsSync(dest)) {
    ok = false;
    say("shim: not installed");
  } else if (!first && !profiled.length) {
    ok = false;
    say(`shim: ${dest} is not first on PATH and no shell profile has the PATH line. Run install.ts again.`);
  } else if (!readFileSync(dest).equals(readFileSync(SHIM)) || state.skill !== SKILL) {
    ok = false;
    say(`shim: ${dest} is ${first ? "first on PATH" : "set first on PATH in new shells"} but it is not the one of this skill folder. Run install.ts again.`);
  } else say(first ? `shim: ${dest} (first on PATH)` : `shim: ${dest} (first on PATH in new shells: ${profiled.join(", ")})`);
}
// 1b. the skill's one dependency (acorn): `scan`, `run` and the clean copy need it, so one command installs everything
if (mode === "install" && !existsSync(join(SKILL, "node_modules", "acorn"))) {
  const r = Bun.spawnSync([process.execPath, "install"], { cwd: SKILL, stdout: "ignore", stderr: "pipe" });
  if (r.exitCode === 0) say("deps: acorn installed");
  else {
    ok = false;
    say(`deps: bun install failed in ${SKILL}: ${r.stderr.toString().trim()}`);
  }
}

// 2. the MCP launchers
let regs: Registration[] = [];
try {
  regs = registrations(real!);
} catch (e) {
  ok = mode === "remove" ? ok : false;
  say(`mcp: the report of REA could not be read (${(e as Error).message})`);
}
for (const r of regs) {
  if (mode === "remove") {
    if (!proxied(r)) continue;
    const sep = r.command.indexOf("--");
    if (sep === -1) {
      ok = false;
      say(`mcp: ${r.client} NOT restored: missing -- separator`);
      continue;
    }
    const why = mcpAdd(real!, r.client, r.command.slice(sep + 1));
    if (why) ok = false;
    say(`mcp: ${r.client} ${why ? `NOT restored: ${why}` : "restored"}`);
  } else if (proxied(r)) say(`mcp: ${r.client} wrapped`);
  else if (r.command_identity !== "owned") say(`mcp: ${r.client} is not a REA launcher that ReClarity can wrap (${r.command_identity}); left alone`);
  else if (mode === "check") {
    ok = false;
    say(`mcp: ${r.client} not wrapped`);
  } else {
    const why = mcpAdd(real!, r.client, [process.execPath, PROXY, "--", ...r.command]);
    if (why) ok = false;
    say(`mcp: ${r.client} ${why ? `NOT wrapped: ${why}` : "wrapped"}`);
  }
}
if (!regs.length) say("mcp: no REA MCP registration found (run `rea setup`, then this command again)");

// 3. remove: the shim goes last, because the unwrap above needs the real REA
if (mode === "remove") {
  for (const f of new Set([...found.filter((f) => f.shim).map((f) => f.file), ...(state.shim && existsSync(state.shim) && (await isShim(state.shim)) ? [state.shim] : [])])) {
    rmSync(f);
    say(`shim: ${f} removed`);
  }
  rmSync(STATE, { force: true });
  for (const f of stripPathLines()) say(`profile: PATH line removed from ${f}`);
}
console.log(out.join("\n"));
process.exit(ok ? 0 : 1);
