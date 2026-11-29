#!/usr/bin/env bun
// A git pre-commit hook, or a plain command: block a commit that stages a write into a target.
// Same check as guard.ts, for an agent whose events cannot run a hook. Optional and opt-in (setup-clarity).
// Run from the project root: bun .reclarity/hooks/pre-commit
import { inTarget, loadConfig, log } from "./lib.ts";

const git = (...a: string[]) => Bun.spawnSync(["git", ...a], { stdout: "pipe", stderr: "pipe" });
const top = git("rev-parse", "--show-toplevel");
if (top.exitCode !== 0) {
  console.error("[reclarity] pre-commit: not a git repository");
  process.exit(1);
}
const dir = top.stdout.toString().trim();
const diff = git("-C", dir, "diff", "--cached", "--name-only", "-z");
if (diff.exitCode !== 0) {
  console.error(`[reclarity] pre-commit: git diff failed: ${diff.stderr.toString().trim()}`);
  process.exit(1);
}
const cfg = loadConfig();
const hit = diff.stdout.toString().split("\0").filter(Boolean).find((f) => inTarget(f, cfg, dir));
if (!hit) process.exit(0);
log(dir, { event: "guard", tool: "Git", rule: "target-read-only" });
console.error(`[reclarity] Blocked (target-read-only). ${hit} is inside a target. Work on a copy: bun ${cfg.antiBla}/scripts/sanitize.ts <target> <copy>.`);
process.exit(1);
