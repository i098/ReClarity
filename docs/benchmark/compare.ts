#!/usr/bin/env bun
// Compares a new bench-lasik.ts result with the latest recorded one (the newest `date` in results/).
// Fails (exit 1) when a JS seed or release file that ReClarity got right in the recorded run is not right now,
// or when the new run has a REA status on the clean copy (bench-lasik.ts --rea) that is worse than the recorded one.
// Results without per-seed cells (bench-repeat.ts, e.g. bla-3.7.0.json) are skipped. A new run without a REA status is not a failure. Both runs are read at their highest BLA version.
//   bun docs/benchmark/compare.ts <new.json> [--results docs/benchmark/results]
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

interface Cell {
  arm: string;
  behaviour: string;
}
export interface FormatCell {
  arm: string;
  result: "restored" | "changed" | "unchanged" | "tool-failed";
  ms: number;
}
export interface Result {
  date: string;
  /** Absent in bench-repeat.ts results (repeated runs per content type): those hold no per-seed cells and are not comparable. */
  versions?: Record<string, { js: Record<string, Cell[]>; release: Record<string, Cell[]>; rea?: { status: string } }>;
  /** Formats table (bench-lasik.ts `formats`): per-format arm rows. Absent in older results. */
  formats?: Record<string, FormatCell[]>;
}

const REA_RANK: Record<string, number> = { failed: 0, limit: 1, ok: 2 };
const newer = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < Math.max(x!.length, y!.length); i++) if ((x![i] ?? 0) !== (y![i] ?? 0)) return (x![i] ?? 0) - (y![i] ?? 0);
  return 0;
};
export const newest = (r: Result): string => Object.keys(r.versions!).sort(newer).at(-1)!;

/** Keys of the cells where ReClarity's copy gives the unhardened output. */
function correct(r: Result): Set<string> {
  const v = r.versions![newest(r)]!;
  const keys = (kind: "js" | "release") => Object.entries(v[kind]).filter(([, cells]) => cells.some((c) => c.arm === "reclarity" && c.behaviour === "equal")).map(([k]) => `${kind}:${k}`);
  return new Set([...keys("js"), ...keys("release")]);
}
/** Byte equality of a format output and its plain twin. For SQLite, the library-version field (header offset 96..99)
 * records the SQLite version that last wrote the file, not the content: ignore it, as the restore-sqlite tests do. */
export function sameFormatBytes(got: Buffer, want: Buffer, sqlite: boolean): boolean {
  if (!sqlite) return got.equals(want);
  if (got.length !== want.length || got.length < 100) return false;
  return got.subarray(0, 96).equals(want.subarray(0, 96)) && got.subarray(100).equals(want.subarray(100));
}

/** Reasons the new result is worse than the recorded one; empty when it is not. A new run without a REA status never fails on REA. */
export function regressions(recorded: Result, now: Result): string[] {
  const [was, is] = [correct(recorded), correct(now)];
  const out = [...was].filter((k) => !is.has(k)).map((k) => `lost a correct answer: ${k}`);
  const [a, b] = [recorded.versions![newest(recorded)]!.rea?.status, now.versions![newest(now)]!.rea?.status];
  if (a && b && REA_RANK[b]! < REA_RANK[a]!) out.push(`REA status on the clean copy: ${a} -> ${b}`);
  if (recorded.formats && now.formats) {
    for (const [key, cells] of Object.entries(recorded.formats)) {
      const wasFmt = cells.find((c) => c.arm === "reclarity")?.result;
      if (wasFmt !== "restored") continue;
      const isFmt = now.formats[key]?.find((c) => c.arm === "reclarity")?.result;
      if (isFmt !== "restored") out.push(`lost a restored format: ${key} (restored -> ${isFmt ?? "missing"})`);
    }
  }
  return out;
}

/** The newest result in `dir` that has per-seed cells (a bench-lasik.ts result). */
export function latestComparable(dir: string): Result | undefined {
  return readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as Result).filter((r) => r.versions).sort((p, q) => p.date.localeCompare(q.date)).at(-1);
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const dir = args.includes("--results") ? args[args.indexOf("--results") + 1]! : join(import.meta.dir, "results");
  const recorded = latestComparable(dir)!;
  const now = JSON.parse(readFileSync(args[0]!, "utf8")) as Result;
  const bad = regressions(recorded, now);
  console.log(`recorded: BLA ${newest(recorded)} (${recorded.date}); now: BLA ${newest(now)} (${now.date})`);
  console.log(bad.length ? bad.join("\n") : "no regression");
  if (!now.versions![newest(now)]!.rea) console.log("REA status on the clean copy: not measured in this run");
  process.exit(bad.length ? 1 : 0);
}
