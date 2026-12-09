#!/usr/bin/env bun
// Side-by-side measured test on the same BLA 3.6.1 bankrupt-hardened inputs:
//   plain  - REA reads the hardened build as it is
//   lasik  - REA reads the LASIK heal output
//   reclarity - ReClarity run.ts prepares a clean copy and REA reads it
// Score per arm: correct answer vs the unhardened program (oracle), wall time, REA exit, output size.
// Formats: every format with a realistic BLA-hardened twin in the repo fixtures is byte-compared to its unhardened twin.
//   bun run.ts --bla <bla cli.js> --lasik <lasik cli.js> --rea '<rea cmd with {target}>' \
//       --work <dir> --out results/before.json [--seeds s1,s2,s3] [--no-rea] [--rea-seconds N] [--md table.md]
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { loadavg } from "node:os";
import { openAsar } from "../../../skills/anti-bla/scripts/lib/asar.ts";
import { TRAP } from "../../../skills/anti-bla/scripts/lib/trap.ts";
import { prepare, run } from "../../../skills/anti-bla/scripts/run.ts";
import { reaLimit } from "../../../skills/anti-bla/scripts/decide.ts";

const HERE = import.meta.dir;
const FX = join(HERE, "../fixtures");
const REPO = resolve(HERE, "../../..");

const args = process.argv.slice(2);
const opt = (n: string) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const bla = opt("--bla");
const lasik = opt("--lasik");
const reaCmd = opt("--rea");
const work = resolve(opt("--work") ?? "/tmp/lasik-compare-work");
const outFile = opt("--out");
const mdFile = opt("--md");
const seeds = (opt("--seeds") ?? "s1,s2,s3").split(",");
const reaSeconds = Number(opt("--rea-seconds") ?? 240);
const noRea = args.includes("--no-rea");

if (!bla || !lasik) {
  console.error('usage: bun run.ts --bla <bla cli.js> --lasik <lasik cli.js> [--rea "rea ... {target}"] --work <dir> --out results/before.json [--seeds s1,s2,s3] [--no-rea] [--rea-seconds N] [--md table.md]');
  process.exit(64);
}

const INTENSITY = "bankrupt";
const INTENT = "Measured test: BLA 3.6.1 protect/harden --intensity bankrupt, seeds s1-s3; arms plain / LASIK heal / ReClarity run; oracle = output of the unhardened program.";

// ---- plumbing ----
const sh = (cmd: string, cwd?: string, timeout = 1_800_000) => {
  const r = spawnSync("bash", ["-c", cmd], { cwd, encoding: "utf8", timeout, killSignal: "SIGKILL", maxBuffer: 256 * 1024 * 1024 });
  return { code: r.status ?? -1, signal: r.signal ?? null, out: r.stdout ?? "", err: r.stderr ?? "" };
};
const timed = <T>(f: () => T): [T, number] => {
  const t = performance.now();
  const v = f();
  return [v, Math.round(performance.now() - t)];
};
const walkFiles = (p: string): string[] => (lstatSync(p).isDirectory() ? readdirSync(p).flatMap((e) => walkFiles(join(p, e))) : [p]);
const treeBytes = (p: string) => (existsSync(p) ? walkFiles(p).reduce((n, f) => n + (lstatSync(f).isSymbolicLink() ? 0 : statSync(f).size), 0) : 0);
const trapCount = (p: string): number => (existsSync(p) ? walkFiles(p).filter((f) => !lstatSync(f).isSymbolicLink() && statSync(f).size < 64e6).reduce((n, f) => n + (readFileSync(f).toString("latin1").match(new RegExp(TRAP.source, "gi"))?.length ?? 0), 0) : 0);
const git = (d: string) => {
  const h = sh(`git -C ${d} rev-parse HEAD`);
  const s = sh(`git -C ${d} status --porcelain`);
  return `${h.out.trim()}${s.out.trim() ? "+dirty" : ""}`;
};

// ---- oracles: ground truth from the unhardened program ----
const baseline = (cmd: string): string => {
  const r = sh(cmd, FX);
  if (r.code !== 0 || !r.out.trim()) throw new Error(`baseline failed (${cmd}): exit ${r.code} ${r.err}`);
  return r.out.trim();
};
const baseJs = baseline(`node check.cjs app`);
const basePy = baseline(`python3 check_py.py release/engine.py`);

export function jsOracle(root: string): "equal" | "diff" | "crash" {
  const rt = join(work, `rt-${Math.random().toString(36).slice(2)}`);
  mkdirSync(rt, { recursive: true });
  symlinkSync(resolve(root, "src"), join(rt, "src"));
  const r = sh(`node ${join(FX, "check.cjs")} ${rt}`, rt, 60_000);
  rmSync(rt, { recursive: true, force: true });
  if (r.code !== 0) return "crash";
  return r.out.trim() === baseJs ? "equal" : "diff";
}
const pyOracle = (file: string): "equal" | "diff" | "crash" => {
  const r = sh(`python3 ${join(FX, "check_py.py")} ${file}`, undefined, 60_000);
  return r.code !== 0 ? "crash" : r.out.trim() === basePy ? "equal" : "diff";
};
function asarOracle(file: string): "equal" | "diff" | "crash" {
  const dir = join(work, `x-${Math.random().toString(36).slice(2)}`);
  try {
    const a = openAsar(file);
    for (const f of a.files) {
      if (f.node.link !== undefined || f.node.unpacked || !/^(src\/|package\.json$)/.test(f.path)) continue;
      mkdirSync(dirname(join(dir, f.path)), { recursive: true });
      writeFileSync(join(dir, f.path), a.read(f));
    }
    a.close();
    return jsOracle(dir);
  } catch {
    return "crash";
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ---- REA ----
type ReaClass = "ok" | "limit" | "failed" | "n/a";
interface ReaOutcome { cls: ReaClass; exitCode: number | null; ms: number; note?: string }

/** Raw REA on `target`: exit code, wall time, and whether the run names a resource limit. */
function bareRea(target: string): ReaOutcome {
  if (!reaCmd) return { cls: "n/a", exitCode: null, ms: 0, note: "no --rea command given" };
  const spool = join(work, `rea-spool-${Math.random().toString(36).slice(2)}.out`);
  const cmd = reaCmd.replaceAll("{target}", `'${target.replaceAll("'", "'\\''")}'`);
  const t = performance.now();
  const r = sh(`timeout -s KILL ${reaSeconds} sh -c ${JSON.stringify(`${cmd} > ${spool}`)}`, undefined, (reaSeconds + 30) * 1000);
  const ms = Math.round(performance.now() - t);
  if (r.signal === "SIGKILL" || r.code === 137) return { cls: "failed", exitCode: 137, ms, note: `REA did not end in ${reaSeconds} s and was killed` };
  const limit = reaLimit({ spool, exitCode: r.code, stderr: r.err });
  rmSync(spool, { force: true });
  return { cls: limit ? "limit" : r.code === 0 ? "ok" : "failed", exitCode: r.code, ms };
}

// ---- inputs: BLA protect / harden, bankrupt, seeds 1-3 ----
function makeJs(seed: string): string {
  const d = join(work, "js", seed);
  rmSync(d, { recursive: true, force: true });
  mkdirSync(join(d, "app", "src"), { recursive: true });
  cpSync(join(FX, "app", "package.json"), join(d, "app", "package.json"));
  cpSync(join(FX, "app", "src"), join(d, "app", "src"), { recursive: true });
  const r = sh(`node ${JSON.stringify(bla)} harden . --intensity ${INTENSITY} --seed ${seed}`, join(d, "app"), 1_800_000);
  const hard = join(d, "hard");
  mkdirSync(hard, { recursive: true });
  cpSync(join(d, "app", "package.json"), join(hard, "package.json"));
  if (!existsSync(join(d, "app", ".bla-hardened", "src"))) throw new Error(`BLA js harden failed for ${seed}: ${(r.out + r.err).slice(0, 300)}`);
  cpSync(join(d, "app", ".bla-hardened", "src"), join(hard, "src"), { recursive: true });
  return hard;
}
function makeAsar(seed: string): string {
  const d = join(work, "asar", seed);
  rmSync(d, { recursive: true, force: true });
  mkdirSync(d, { recursive: true });
  const plain = join(FX, "release", "app.asar");
  const hard = join(d, "hardened.asar");
  const r = sh(`node ${JSON.stringify(bla)} protect ${JSON.stringify(plain)} --intensity ${INTENSITY} --seed ${seed} -o ${JSON.stringify(hard)}`, d, 1_800_000);
  if (!existsSync(hard)) throw new Error(`BLA asar protect failed for ${seed}: ${(r.out + r.err).slice(0, 300)}`);
  return hard;
}
function makePy(seed: string): string {
  const d = join(work, "py", seed);
  rmSync(d, { recursive: true, force: true });
  mkdirSync(d, { recursive: true });
  const plain = join(FX, "release", "engine.py");
  const hard = join(d, "hardened.py");
  const r = sh(`node ${JSON.stringify(bla)} protect ${JSON.stringify(plain)} --intensity ${INTENSITY} --seed ${seed} -o ${JSON.stringify(hard)}`, d, 1_800_000);
  if (!existsSync(hard)) throw new Error(`BLA py protect failed for ${seed}: ${(r.out + r.err).slice(0, 300)}`);
  return hard;
}

// ---- arms ----
type Arm = "plain" | "lasik" | "reclarity";
type Behaviour = "equal" | "diff" | "crash" | "tool-failed";
interface Cell {
  arm: Arm;
  behaviour: Behaviour;
  prepMs: number;
  /** ReClarity clean copy alone, without REA (reclarity arm only). */
  cleanMs?: number;
  /** REA wall time; inside prepMs for the reclarity arm (run.ts runs REA). */
  reaMs?: number;
  /** End to end: prep + REA until the answer. For reclarity, prepMs already includes REA. */
  e2eMs: number;
  bytesBefore: number;
  bytesAfter: number;
  trapWords: number;
  reaCls: ReaClass;
  reaExit: number | null;
  reaNote?: string;
}
const cell = (arm: Arm, before: number, b: Behaviour, prepMs: number, after: number, traps: number, rea: ReaOutcome, cleanMs?: number): Cell => ({
  arm, behaviour: b, prepMs, bytesBefore: before, bytesAfter: after, trapWords: traps,
  e2eMs: prepMs + (rea.ms || 0),
  ...(cleanMs !== undefined ? { cleanMs } : {}),
  ...(rea.ms ? { reaMs: rea.ms } : {}),
  reaCls: rea.cls, reaExit: rea.exitCode, ...(rea.note ? { reaNote: rea.note } : {}),
});
/** LASIK heal output path: a directory mirror for a directory input, the healed file for a file input. */
function healOutput(input: string, out: string): string | undefined {
  const r = sh(`node ${JSON.stringify(lasik)} heal ${JSON.stringify(input)} -o ${JSON.stringify(out)} --json`, undefined, 600_000);
  if (r.code !== 0 || !existsSync(out)) return undefined;
  if (statSync(input).isDirectory()) return out;
  const direct = join(out, basename(input));
  if (existsSync(direct)) return direct;
  const files = readdirSync(out).filter((n) => statSync(join(out, n)).isFile());
  return files.length === 1 ? join(out, files[0]!) : undefined;
}
/** ReClarity run.ts on `target`: verdict, clean copy path, last REA attempt, wall time. Without a REA command, prepare() still makes the clean copy. */
function runReclarity(target: string, kind: string, seed: string): { verdict: string; prepared: string; outcome: ReaOutcome; ms: number } {
  const t = performance.now();
  let rep: { verdict: string; prepared: string; attempts: { exitCode: number | null }[]; reason?: string };
  if (!reaCmd) {
    const p = join(work, "rc", kind, seed);
    const prepared = prepare(target, p, `${kind}-${seed}`, false);
    rep = { verdict: "clear", prepared, attempts: [] };
  } else rep = run(target, { work: join(work, "rc", kind, seed), rea: reaCmd });
  const ms = Math.round(performance.now() - t);
  const last = rep.attempts.at(-1);
  let outcome: ReaOutcome;
  if (!reaCmd) outcome = { cls: "n/a", exitCode: null, ms: 0 };
  else if (!last) outcome = { cls: rep.verdict === "capped" ? "failed" : "failed", exitCode: null, ms: 0, note: `run.ts: ${rep.verdict} ${rep.reason ?? ""}` };
  else {
    const limit = reaLimit(last);
    outcome = { cls: limit ? "limit" : last.exitCode === 0 ? "ok" : "failed", exitCode: last.exitCode, ms: 0, note: `run.ts verdict ${rep.verdict}` };
  }
  return { verdict: rep.verdict, prepared: rep.prepared, outcome, ms };
}
function runGroup(kind: "js" | "asar" | "py", seed: string): { before: number; cells: Cell[]; hard: string } {
  const maker = kind === "js" ? makeJs : kind === "asar" ? makeAsar : makePy;
  const hard = maker(seed);
  const before = treeBytes(hard);
  const oracle = (p: string): Behaviour => {
    if (!p || !existsSync(p)) return "tool-failed";
    try {
      return kind === "js" ? jsOracle(p) : kind === "asar" ? asarOracle(p) : pyOracle(p);
    } catch {
      return "crash";
    }
  };
  const noReaForPy = kind === "py" ? { cls: "n/a" as ReaClass, exitCode: null, ms: 0, note: "REA has no Python analysis command" } : undefined;
  const cells: Cell[] = [];

  cells.push(cell("plain", before, oracle(hard), 0, before, trapCount(hard), noReaForPy ?? bareRea(hard)));

  const lOut = join(work, kind, seed, "hard.lasik");
  const [healed, healMs] = timed(() => healOutput(hard, lOut));
  cells.push(healed
    ? cell("lasik", before, oracle(healed), healMs, treeBytes(healed), trapCount(healed), noReaForPy ?? bareRea(healed))
    : { arm: "lasik", behaviour: "tool-failed", prepMs: healMs, bytesBefore: before, bytesAfter: 0, trapWords: 0, reaCls: "failed", reaExit: null, e2eMs: healMs, reaNote: "LASIK heal failed or produced no output" });

  const rc = kind === "py"
    ? (() => {
        const t = performance.now();
        let prepared: string | undefined;
        try {
          prepared = prepare(hard, join(work, "rc", kind, seed), `${kind}-${seed}`, true);
        } catch {
          prepared = undefined;
        }
        return { verdict: "clear", prepared, outcome: { cls: "n/a", exitCode: null, ms: 0 }, ms: Math.round(performance.now() - t) };
      })()
    : runReclarity(hard, kind, seed);
  const prepared = rc.prepared && existsSync(rc.prepared) ? rc.prepared : undefined;
  const [cleanPath, cleanMs] = timed(() => {
    try {
      return prepare(hard, join(work, "cleant", kind, seed), `${kind}-${seed}-clean`, kind === "py");
    } catch {
      return undefined;
    }
  });
  const rcCleanMs = kind === "py" ? rc.ms : cleanPath ? cleanMs : undefined;
  cells.push(prepared
    ? cell("reclarity", before, oracle(prepared), rc.ms, treeBytes(prepared), trapCount(prepared), noReaForPy ?? rc.outcome, rcCleanMs)
    : { arm: "reclarity", behaviour: "tool-failed", prepMs: rc.ms, bytesBefore: before, bytesAfter: 0, trapWords: 0, reaCls: rc.outcome.cls, reaExit: rc.outcome.exitCode, e2eMs: rc.ms, reaNote: `run.ts verdict ${rc.verdict}` });

  return { before, cells, hard };
}

// ---- other formats: BLA fixture vs its unhardened twin (byte equality) ----
const PAIRS: [string, string][] = [
  ["app.evm", "app.bla.evm"], ["app.flutter.so", "app.bla.flutter.so"], ["app.pcap", "app.bla.pcap"], ["app.sqlite", "app.bla.sqlite"], ["go.elf", "go.bla.elf"],
  ["ledger.py", "ledger.bla.py"], ["ledger.py312.pyc", "ledger.py312.bla.pyc"], ["ledger.py314.pyc", "ledger.py314.bla.pyc"], ["ledger.py37.pyc", "ledger.py37.bla.pyc"],
  ["tiny.beam", "tiny.bla.beam"], ["tiny.gguf", "tiny.bla.gguf"], ["tiny.safetensors", "tiny.bla.safetensors"], ["tiny.wasm", "tiny.bla.wasm"],
];
type FmtResult = "restored" | "changed" | "unchanged" | "tool-failed";
function formatRows(): Record<string, { arm: Arm; result: FmtResult; ms: number }[]> {
  const fx = join(REPO, "skills/anti-bla/tests/fixtures");
  const rows: Record<string, { arm: Arm; result: FmtResult; ms: number }[]> = {};
  for (const [plain, blaName] of PAIRS) {
    const want = readFileSync(join(fx, plain));
    const hardened = readFileSync(join(fx, blaName));
    const classify = (got: Buffer | undefined): FmtResult => (!got ? "tool-failed" : got.equals(want) ? "restored" : got.equals(hardened) ? "unchanged" : "changed");
    const inDir = join(work, "fmt", blaName, "in");
    rmSync(join(work, "fmt", blaName), { recursive: true, force: true });
    mkdirSync(inDir, { recursive: true });
    cpSync(join(fx, blaName), join(inDir, blaName));
    const [l, lMs] = timed(() => healOutput(join(inDir, blaName), join(work, "fmt", blaName, "lasik")));
    const [c, cMs] = timed(() => {
      try {
        return prepare(join(inDir, blaName), join(work, "rc", "fmt"), `fmt-${blaName}`, blaName.endsWith(".py"));
      } catch {
        return undefined;
      }
    });
    rows[blaName] = [
      { arm: "plain", result: "unchanged", ms: 0 },
      { arm: "lasik", result: classify(l && existsSync(l) ? readFileSync(l) : undefined), ms: lMs },
      { arm: "reclarity", result: classify(c && existsSync(c) ? readFileSync(c) : undefined), ms: cMs },
    ];
    console.error(`format ${blaName}: ${rows[blaName]!.map((r) => `${r.arm}=${r.result}`).join(" ")}`);
  }
  return rows;
}

// ---- run ----
mkdirSync(work, { recursive: true });
writeFileSync(join(work, "package.json"), JSON.stringify({ type: "commonjs" }));

const result: Record<string, unknown> = {
  intent: INTENT,
  date: new Date().toISOString(),
  host: { node: process.version, bun: Bun.version, load1: loadavg()[0] },
  reclarity: git(REPO),
  lasik: git(dirname(dirname(lasik))),
  bla: sh(`node ${JSON.stringify(bla)} --version`).out.trim(),
  rea: reaCmd ? "rea " + sh(`node /tmp/fm-bla361/node_modules/rea-agents/scripts/rea.mjs --version`).out.trim() : null,
  reaSeconds,
  intensity: INTENSITY,
  seeds,
  formats: noRea ? {} : formatRows(),
};

for (const kind of ["js", "asar", "py"] as const) {
  const bySeed: Record<string, { before: number; cells: Cell[] }> = {};
  for (const seed of seeds) {
    const g = runGroup(kind, seed);
    bySeed[seed] = { before: g.before, cells: g.cells };
    console.error(`${kind} ${seed}: ${g.cells.map((x) => `${x.arm}=${x.behaviour}/${x.bytesAfter}B/${x.prepMs}ms rea=${x.reaCls}`).join("  ")}`);
  }
  result[kind] = bySeed;
}

if (outFile) {
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify(result, null, 2) + "\n");
}
if (mdFile) {
  const md: string[] = [`# ${INTENT}`, "", `Date: ${result.date}`, `Host: ${JSON.stringify(result.host)}`, `ReClarity: ${result.reclarity}`, `LASIK: ${result.lasik}`, `BLA: ${result.bla}`, `REA: ${result.rea}`, `REA per-run cap: ${reaSeconds}s (killed beyond)`, ""];
  for (const kind of ["js", "asar", "py"] as const) {
    md.push(`## ${kind === "js" ? "JS app (BLA harden" : kind === "asar" ? "Electron ASAR (BLA protect" : "Python source (BLA protect"} --intensity bankrupt)`, "", "| seed | arm | correct | prep ms | clean ms | rea ms | e2e ms | bytes after | trap words | rea | rea exit |", "|---|---|---|---|---|---|---|---|---|---|---|");
    for (const [seed, g] of Object.entries(result[kind] as Record<string, { cells: Cell[] }>)) {
      for (const c of g.cells) md.push(`| ${seed} | ${c.arm} | ${c.behaviour} | ${c.prepMs} | ${c.cleanMs ?? "–"} | ${c.reaMs ?? "–"} | ${c.e2eMs} | ${c.bytesAfter} | ${c.trapWords} | ${c.reaCls} | ${c.reaExit ?? "–"} |`);
    }
    md.push("");
  }
  md.push("## Other formats (BLA fixture vs unhardened twin, byte equality)", "", "| format | arm | result | ms |", "|---|---|---|---|");
  for (const [f, rows] of Object.entries(result.formats as Record<string, { arm: Arm; result: FmtResult; ms: number }[]>)) {
    for (const r of rows) md.push(`| ${f} | ${r.arm} | ${r.result} | ${r.ms} |`);
  }
  writeFileSync(mdFile, md.join("\n") + "\n");
}
