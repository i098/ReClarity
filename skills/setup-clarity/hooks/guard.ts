#!/usr/bin/env bun
// PreToolUse: a target is read-only and is never run raw. Blocks (exit 2): writes into a target, and a run of a
// target outside anti-bla's sandbox. Reads and greps are allowed: the fence flags what they return.
// Optional and opt-in (setup-clarity). The current route is the `rea` shim of anti-bla, which judges what REA reads;
// this hook stops a tool call before it runs.
import { resolve } from "node:path";
import { inTarget, loadConfig, log, readInput, root } from "./lib.ts";

const WRITE = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit", "write_file", "replace", "apply_patch"]);
const SHELL = new Set(["Bash", "run_shell_command", "shell"]);
const START = String.raw`^\s*(?:\w+=\S*\s+)*`;
const RUNNER = new RegExp(START + String.raw`(?:node|nodejs|bun|deno|python3?|java|ruby|perl|php|go run|cargo run|dotnet|wasmtime|wasmer|electron|npx|bash|sh|zsh|source)\s`);
const MUTATE = new RegExp(START + String.raw`(?:rm|mv|sed\s+-i|tee|truncate|chmod|patch|dd|ln)\s`);
const COPY = new RegExp(START + String.raw`(?:cp|install)\s+(.*)$`);
/** One argument: a quoted string whole and without its quotes, so that a path with a space stays one path. */
const ARG = /"([^"]*)"|'([^']*)'|([^\s"']+)/g;
const REDIRECT = new RegExp(String.raw`>>?\s*(?:${ARG.source})`, "g");
const unquote = (m: RegExpMatchArray): string => m[1] ?? m[2] ?? m[3] ?? "";
const args = (s: string): string[] => [...s.matchAll(ARG)].map(unquote);
/** Destination of `cp`/`install`: the `-t` value, else the last argument that is not a flag. */
function copyDest(part: string): string | undefined {
  const rest = part.match(COPY)?.[1];
  if (rest === undefined) return undefined;
  const a = args(rest);
  const t = a.findIndex((x) => x === "-t" || x === "--target-directory");
  return t >= 0 ? a[t + 1] : a.filter((x) => !x.startsWith("-")).at(-1);
}
/**
 * Words of a piece that can name a path outside the cwd: each argument, each argument inside a quoted one, and each run between
 * spaces, quotes and `=<>()`, since `sh -c 'node "/p q/dist/a.js"'` and `--out=/p/dist` hold a path inside one argument. A word
 * without a slash is a name in the cwd, which the plain target name covers.
 */
const paths = (part: string): string[] => {
  const a = args(part);
  return [...new Set([...a, ...a.flatMap(args), ...part.split(/[\s'"=<>()]+/)])].filter((w) => w.includes("/"));
};
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A piece that starts with one of anti-bla's own tools, in the configured anti-bla folder. */
const ANTI_BLA = new RegExp(String.raw`^\s*bun\s+(?:\S*/)?${esc(loadConfig().antiBla.replace(/^\.\//, ""))}/scripts/[\w-]+\.ts\b`);

const i = await readInput();
const cfg = loadConfig();
if (!cfg.targets.length) process.exit(0);
const dir = root(i);
const input = i.tool_input ?? {};
const tool = i.tool_name ?? "";
const deny = (rule: string, why: string): never => {
  log(dir, { event: "guard", tool, rule });
  console.error(`[reclarity] Blocked (${rule}). ${why}`);
  process.exit(2);
};

if (WRITE.has(tool)) {
  const p = String(input.file_path ?? input.path ?? input.notebook_path ?? "");
  if (p && inTarget(p, cfg, dir)) deny("target-read-only", `${p} is inside a target. Do not edit it. Clean a copy: bun ${cfg.antiBla}/scripts/sanitize.ts <target> <copy>.`);
  const patch = String(input.input ?? input.patch ?? "");
  const hit = patch.match(/^\*\*\* (?:Update|Add|Delete) File: (.+)$/gm)?.find((l) => inTarget(l.replace(/^\*\*\* \w+ File: /, ""), cfg, dir));
  if (hit) deny("target-read-only", `${hit} is inside a target. Clean a copy instead.`);
}

if (SHELL.has(tool)) {
  const alt = Object.fromEntries(cfg.targets.map((t) => [t, [t.replace(/^\.\//, ""), resolve(cfg.root ?? dir, t)].map(esc).join("|")]));
  // Judge each piece of a compound command alone: `bun .../scan.ts dist; node dist/app.js` must still block the second.
  for (const part of String(input.command ?? "").split(/&&|\|\||[;|\n]/)) {
    // A target is named as written, or by any path whose place is in it: the project has a real path and one through each link to it.
    const words = paths(part);
    const only = (t: string) => ({ ...cfg, targets: [t] });
    const named = cfg.targets.find((t) => new RegExp(String.raw`(?:^|[\s'"=<>(])(?:\./)?(?:${alt[t]})(?=[/\s'"]|$)`).test(part) || words.some((w) => inTarget(w, only(t), dir)));
    if (!named) continue;
    const e = `(?:${alt[named]})`;
    const dest = copyDest(part);
    if (dest && inTarget(dest, cfg, dir)) deny("target-read-only", `This command would copy into ${named}. Copying out of a target is allowed; copying in is not.`);
    const redirected = [...part.matchAll(REDIRECT)].some((m) => inTarget(unquote(m), cfg, dir));
    if (MUTATE.test(part) || redirected) deny("target-read-only", `This command would change ${named}. Work on a copy.`);
    if (ANTI_BLA.test(part)) continue;
    const first = args(part)[0] ?? "";
    if (RUNNER.test(part) || new RegExp(`^\\s*(?:\\./)?${e}(?:[/\\s]|$)`).test(part) || (first.includes("/") && inTarget(first, cfg, dir)))
      deny("run-in-sandbox", `This command would run ${named} outside the sandbox. A hardened build can hold decoy code. Use: bun ${cfg.antiBla}/scripts/run.ts ${named} --work <dir> --rea "<command with {target}>".`);
  }
}
