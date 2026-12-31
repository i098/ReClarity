#!/usr/bin/env bun
// Repeated benchmark for one BLA version: every content type is hardened --runs times, each time with a new seed, and
// each hardened build goes through LASIK and ReClarity. The pass rate per type and arm gets a 95% Wilson interval.
// A JS or release run passes when the oracle output equals the unhardened app (see bench-lasik.ts); a format run passes
// when the output equals the unhardened file byte for byte.
//   bun docs/benchmark/bench-repeat.ts --bla 3.7.0=/path/to/bla --lasik /path/to/lasik/dist/cli.js --work /tmp/rep --runs 10 --out r.json
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { loadavg } from "node:os";
import { dirname, join } from "node:path";
import { REPO, buildJs, git, initBenchmark, jsOracle, releaseRows, runLasik, runReclarity, sh, work } from "./bench-lasik.ts";

const lasik = initBenchmark();
const args = process.argv.slice(2);
const opt = (n: string) => args[args.indexOf(n) + 1];
const [ver, bla] = opt("--bla")!.split("=") as [string, string];
const runs = Number(opt("--runs") ?? 10);
const outFile = opt("--out");

/** 95% Wilson score interval for k passes of n runs. */
export function wilson(k: number, n: number, z = 1.96): [number, number] {
  if (!n) return [0, 1];
  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = p + (z * z) / (2 * n);
  const h = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (c - h) / d), Math.min(1, (c + h) / d)];
}

type Arm = "lasik" | "reclarity";
const JS: Record<string, { flags: string[]; esm?: boolean }> = {
  "js-cjs": { flags: [] },
  "js-esm": { flags: [], esm: true },
  "js-balanced": { flags: ["--intensity", "balanced"] },
  "js-self-seal": { flags: ["--self-seal"] },
  "js-sidecar": { flags: ["--sidecar-entangle"] },
  "js-directives-weave": { flags: ["--llm-directives", "--weave-decoys"] },
};
const FORMATS = ["app.evm", "app.flutter.so", "app.pcap", "app.sqlite", "go.elf", "ledger.py", "ledger.py312.pyc", "ledger.py314.pyc", "ledger.py37.pyc", "tiny.beam", "tiny.gguf", "tiny.safetensors", "tiny.wasm"];
const FX = join(REPO, "skills/anti-bla/tests/fixtures");

/** One row per run, type and arm. */
const raw: { run: number; seed: string; type: string; arm: Arm; pass: boolean; result: string; ms: number }[] = [];
for (let i = 1; i <= runs; i++) {
  const seed = `r${i}x${(i * 2654435761 >>> 0).toString(36)}`;
  for (const [type, t] of Object.entries(JS)) {
    const dist = buildJs(ver, bla, `${type}-${i}`, ["--seed", seed, ...t.flags], t.esm);
    if (jsOracle(dist) !== "equal") throw new Error(`hardened ${type} run ${i} does not pass the oracle: ${dist}`);
    const l = runLasik(dist, `${dist}.lasik`);
    const lb = l.ok ? jsOracle(`${dist}.lasik`) : "tool-failed";
    const c = runReclarity(dist, `${type}-${i}`);
    const cb = c.path ? jsOracle(c.path) : "tool-failed";
    raw.push({ run: i, seed, type, arm: "lasik", pass: lb === "equal", result: lb, ms: l.ms });
    raw.push({ run: i, seed, type, arm: "reclarity", pass: cb === "equal", result: cb, ms: c.ms });
    console.error(`${i} ${type}: lasik=${lb} reclarity=${cb}`);
    rmSync(dirname(dirname(dist)), { recursive: true, force: true });
  }
  const rel = releaseRows(ver, bla, seed);
  rmSync(join(work, ver, "release"), { recursive: true, force: true });
  for (const [type, cells] of Object.entries(rel)) for (const c of cells) if (c.arm !== "plain") raw.push({ run: i, seed, type, arm: c.arm, pass: c.behaviour === "equal", result: c.behaviour, ms: c.prepMs });
  for (const f of FORMATS) {
    const d = join(work, "fmtrep", f);
    rmSync(d, { recursive: true, force: true });
    mkdirSync(d, { recursive: true });
    cpSync(join(FX, f), join(d, f));
    sh(`${bla} protect ${f} -o hard/${f} --seed ${seed} --intensity bankrupt`, d, 600_000);
    const hard = join(d, "hard", f);
    if (!existsSync(hard)) throw new Error(`bla protect gave no ${f} in run ${i}`);
    const want = readFileSync(join(FX, f));
    const hardened = readFileSync(hard);
    const classify = (p?: string) => (!p || !existsSync(p) ? "tool-failed" : readFileSync(p).equals(want) ? "restored" : readFileSync(p).equals(hardened) ? "unchanged" : "changed");
    const l = runLasik(join(d, "hard"), join(d, "lasik"));
    const c = runReclarity(hard, `fmt-${f}-${i}`);
    for (const [arm, result, ms] of [["lasik", classify(l.ok ? join(d, "lasik", f) : undefined), l.ms], ["reclarity", classify(c.path), c.ms]] as const) raw.push({ run: i, seed, type: `format ${f}`, arm, pass: result === "restored", result, ms });
    console.error(`${i} ${f}: ${raw.slice(-2).map((r) => `${r.arm}=${r.result}`).join(" ")}`);
    if (f === "tiny.wasm") {
      // `bla harden` writes bla-harden-summary.json (the export rename map) next to the file; `bla protect` does not.
      mkdirSync(join(d, "in"));
      cpSync(join(FX, f), join(d, "in", f));
      sh(`${bla} harden in -o hout --seed ${seed} --intensity bankrupt`, d, 600_000);
      const lh = runLasik(join(d, "hout"), join(d, "lasik-h"));
      const ch = runReclarity(join(d, "hout", f), `fmt-harden-${f}-${i}`);
      for (const [arm, result, ms] of [["lasik", classify(lh.ok ? join(d, "lasik-h", f) : undefined), lh.ms], ["reclarity", classify(ch.path), ch.ms]] as const) raw.push({ run: i, seed, type: `format ${f} (bla harden)`, arm, pass: result === "restored", result, ms });
      console.error(`${i} ${f} (bla harden): ${raw.slice(-2).map((r) => `${r.arm}=${r.result}`).join(" ")}`);
    }
    rmSync(d, { recursive: true, force: true });
  }
  rmSync(join(work, "rc"), { recursive: true, force: true });
}

const summary: Record<string, Record<Arm, { runs: number; passes: number; rate: number; ci95: [number, number]; wallMs: number }>> = {};
for (const r of raw) {
  const s = (summary[r.type] ??= {} as (typeof summary)[string]);
  const a = (s[r.arm] ??= { runs: 0, passes: 0, rate: 0, ci95: [0, 1], wallMs: 0 });
  a.runs++;
  a.wallMs += r.ms;
  if (r.pass) a.passes++;
}
for (const s of Object.values(summary)) for (const a of Object.values(s)) {
  a.rate = a.passes / a.runs;
  a.ci95 = wilson(a.passes, a.runs).map((x) => Math.round(x * 1000) / 1000) as [number, number];
}
const result = {
  date: new Date().toISOString(),
  host: { node: process.version, bun: Bun.version, load1: loadavg()[0] },
  reclarity: git(REPO),
  lasik: git(dirname(dirname(lasik))),
  bla: sh(`${bla} --version`).out.trim(),
  runsPerType: runs,
  summary,
  raw,
};
for (const [type, s] of Object.entries(summary)) console.error(`${type}: ${Object.entries(s).map(([arm, a]) => `${arm} ${a.passes}/${a.runs} [${a.ci95.join(", ")}]`).join("  ")}`);
if (outFile) writeFileSync(outFile, JSON.stringify(result, null, 2) + "\n");
