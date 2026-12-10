#!/usr/bin/env bun
// Tells whether the newest published `bla-agents` release is newer than the newest recorded benchmark result.
//   bun docs/benchmark/check-new.ts [--latest <version>] [--results docs/benchmark/results]
// Prints `recorded: <version>` and `latest: <version>`; exits 0 when there is nothing new,
// 2 when a newer release exists (the caller then runs the benchmark job). With --latest, the value is
// used instead of fetching the npm registry (tests and dry runs).
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const newer = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < Math.max(x!.length, y!.length); i++) if ((x![i] ?? 0) !== (y![i] ?? 0)) return (x![i] ?? 0) - (y![i] ?? 0);
  return 0;
};

/** Every BLA version a results file names: its top-level `bla`, or the keys of `versions`. */
export function versionsIn(r: Record<string, unknown>): string[] {
  const out: string[] = [];
  if (typeof r.bla === "string") out.push(r.bla);
  const v = r.versions as Record<string, unknown> | undefined;
  if (v) for (const k of Object.keys(v)) out.push(k);
  return out;
}

/** The newest BLA version recorded in `dir`, or undefined when no results file names one. */
export function newestRecorded(dir: string): string | undefined {
  const all = readdirSync(dir).filter((f) => f.endsWith(".json")).flatMap((f) => versionsIn(JSON.parse(readFileSync(join(dir, f), "utf8"))));
  return all.sort(newer).at(-1);
}

export function isNew(recorded: string | undefined, latest: string): boolean {
  return !recorded || newer(latest, recorded) > 0;
}

async function latestNpm(): Promise<string> {
  const res = await fetch("https://registry.npmjs.org/bla-agents/latest");
  if (!res.ok) throw new Error(`npm registry: HTTP ${res.status}`);
  const j = (await res.json()) as { version?: string };
  if (!j.version) throw new Error("npm registry: no version in the latest tag");
  return j.version;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const dir = args.includes("--results") ? args[args.indexOf("--results") + 1]! : join(import.meta.dir, "results");
  const latest = args.includes("--latest") ? args[args.indexOf("--latest") + 1]! : await latestNpm();
  const recorded = newestRecorded(dir);
  console.log(`recorded: ${recorded ?? "none"}`);
  console.log(`latest: ${latest}`);
  process.exit(isNew(recorded, latest) ? 2 : 0);
}
