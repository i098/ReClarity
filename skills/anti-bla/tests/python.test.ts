// Fixtures: tests/fixtures/ledger.bla.py and ledger.py<ver>.bla.pyc are real `bla protect --intensity bankrupt
// --seed fixture-1 --weave-decoys` output for ledger.py: BLA 3.1.0 for 3.9, 3.12, 3.14, BLA 3.2.2 (38d26d5) for 3.7 and 3.8.
// The plain .pyc files are ledger.py compiled (`py_compile`, dfile "ledger.py"). ledger.py312.tarpit.pyc is ledger.bla.py
// compiled the same way by CPython 3.12: BLA's source tarpit as ordinary bytecode.
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { coverage, quarantineCopy } from "../scripts/coverage.ts";
import { PYC_STEMS } from "../scripts/lib/pytarpit.ts";
import { cleanPyc, coverageVenv, pycMagic, pythonForMagic } from "../scripts/lib/pybox.ts";
import { prepare } from "../scripts/run.ts";
import { sanitize } from "../scripts/sanitize.ts";
import { scan } from "../scripts/scan.ts";
import { FIXTURES, nixClosureOf, readFixture } from "./fixtures/make.ts";

const sandboxWorks = !!Bun.which("bwrap") && Bun.spawnSync(["bwrap", "--ro-bind", "/", "/", "true"]).exitCode === 0;
const tmp = mkdtempSync(join(tmpdir(), "antibla-py-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const LEDGER_OUT = "total 26\ndiscount 90.0\nlicense True\n";
/** BLA's `py37` layout (3.7), `py38` (3.8-3.10) and `py311` (3.11+). */
const PYC_VERSIONS = ["37", "38", "39", "312", "314"];
/** Blank lines dropped: BLA leaves its own spacing behind, which cleaning does not restore. */
const squash = (s: string): string => s.split("\n").filter((l) => l.trim()).join("\n");
const pyDir = (name: string, files: Record<string, string | Buffer>): string => {
  const d = join(tmp, name);
  mkdirSync(d, { recursive: true });
  for (const [f, body] of Object.entries(files)) writeFileSync(join(d, f), body);
  return d;
};
// The env holds no PATH, so a bare name is resolved here, on the PATH the code under test searches.
const runPy = (python: string, file: string): string => Bun.spawnSync([Bun.which(python) ?? python, "-I", file], { stdout: "pipe", stderr: "pipe", env: {} }).stdout.toString();

describe("scan: Python shapes", () => {
  test("real BLA tarpit source is flagged; the plain source scores 0", () => {
    const hard = scan(join(FIXTURES, "ledger.bla.py"));
    expect(hard.level).toBe("hardened");
    expect(hard.findings.find((f) => f.id === "python_tarpit")!.count).toBeGreaterThanOrEqual(10);
    expect(scan(join(FIXTURES, "ledger.py")).score).toBe(0);
  });

  test("a lone decoy-shaped def is not a tarpit", () => {
    const f = pyDir("lone", { "a.py": "def reduce_pipeline_shard_4575(seed: int = 0, depth: int = 0) -> int:\n    return seed\n" });
    expect(scan(f).score).toBe(0);
  });

  test("real BLA .pyc decoy code objects and honey trailer are flagged; the plain .pyc scores 0", () => {
    for (const v of PYC_VERSIONS) {
      const hard = scan(join(FIXTURES, `ledger.py${v}.bla.pyc`));
      expect(hard.findings.map((f) => f.id)).toEqual(expect.arrayContaining(["pyc_decoy_code", "bait_text"]));
      expect(scan(join(FIXTURES, `ledger.py${v}.pyc`)).score).toBe(0);
    }
  });

});

describe.skipIf(!sandboxWorks)("coverage.py tarpit", () => {
  test("real BLA tarpit: decoys, state, slot, weave lines and warm-up call go; real code stays and runs the same", () => {
    const app = pyDir("bla", { "main.py": readFileSync(join(FIXTURES, "ledger.bla.py")) });
    const rep = coverage(app);
    expect(rep.exitCode).toBe(0);
    expect(rep.counts.decoy_suspect + rep.counts.tarpit_ran).toBeGreaterThan(25);
    const out = join(tmp, "bla-out");
    const { removed } = quarantineCopy(app, rep, out);
    expect(removed).toBeGreaterThan(30);
    const cleaned = readFileSync(join(out, "main.py"), "utf8");
    expect(squash(cleaned)).toBe(squash(readFileSync(join(FIXTURES, "ledger.py"), "utf8")));
    expect(cleaned).not.toMatch(/enclave|attestation|BUNDLE_RECORD/i);
    expect(runPy("python3", join(out, "main.py"))).toBe(LEDGER_OUT);
    expect(readFileSync(`${out}.quarantine.json`, "utf8")).toContain("BUNDLE_RECORD_SHARED_SLOT_580A");
    expect(readFileSync(join(app, "main.py"), "utf8")).toContain("BUNDLE_RECORD"); // original untouched
  });

  test("a decoy that real code calls stays, with what it names; the rest of the tarpit still goes", () => {
    const bla = readFileSync(join(FIXTURES, "ledger.bla.py"), "utf8");
    const decoy = bla.match(/^def (\w+_[0-9a-f]{4})\(seed: int = 0, depth: int = 0\) -> int:$/m)![1]!;
    const src = bla.replace('\nif __name__ == "__main__":', `\nprint("decoy", ${decoy}(3, 0))\nif __name__ == "__main__":`);
    expect(src).not.toBe(bla);
    const app = pyDir("called", { "main.py": src });
    const rep = coverage(app);
    const out = join(tmp, "called-out");
    quarantineCopy(app, rep, out);
    const cleaned = readFileSync(join(out, "main.py"), "utf8");
    expect(cleaned).toContain(`def ${decoy}(`);
    expect(cleaned).toContain("hydrate_session_cache_1234");
    expect(cleaned.length).toBeLessThan(src.length); // the called decoy keeps the decoys it calls: that part of the tarpit stays
    const before = runPy("python3", join(app, "main.py"));
    expect(runPy("python3", join(out, "main.py"))).toBe(before);
  });

  test("a decoy another file imports stays", () => {
    const bla = readFileSync(join(FIXTURES, "ledger.bla.py"), "utf8");
    const decoy = bla.match(/^def (\w+_[0-9a-f]{4})\(seed: int = 0, depth: int = 0\) -> int:$/m)![1]!;
    const app = pyDir("imported", { "ledger.py": bla.replace('if __name__ == "__main__":', "if False:"), "main.py": `import ledger\nprint(ledger.${decoy}(1, 0))\n` });
    const out = join(tmp, "imported-out");
    quarantineCopy(app, coverage(app), out);
    expect(readFileSync(join(out, "ledger.py"), "utf8")).toContain(`def ${decoy}(`);
  });

  test("decoy-looking names without the tarpit's state, slot and count are never removed", () => {
    const src = [1, 2, 3].map((i) => `def reduce_pipeline_shard_46${i}5(seed: int = 0, depth: int = 0) -> int:\n    return seed\n`).join("\n");
    const app = pyDir("lookalike", { "main.py": `${src}\nprint("ok")\n` });
    const rep = coverage(app);
    expect(rep.counts.decoy_suspect + rep.counts.tarpit_ran).toBe(0);
    const out = join(tmp, "lookalike-out");
    expect(quarantineCopy(app, rep, out).removed).toBe(0);
    expect(readFileSync(join(out, "main.py"), "utf8")).toBe(readFileSync(join(app, "main.py"), "utf8"));
  });

  test("a target that crashes quarantines nothing", () => {
    const bla = readFileSync(join(FIXTURES, "ledger.bla.py"), "utf8");
    const app = pyDir("crash", { "main.py": bla.replace('\nif __name__ == "__main__":', '\nraise SystemExit(3)\nif __name__ == "__main__":') });
    const rep = coverage(app);
    expect(rep.exitCode).toBe(3);
    const out = join(tmp, "crash-out");
    expect(quarantineCopy(app, rep, out).removed).toBe(0);
    expect(readFileSync(join(out, "main.py"), "utf8")).toBe(readFileSync(join(app, "main.py"), "utf8"));
  });

  test("target runs without network, home files or inherited secrets", () => {
    process.env.ANTI_BLA_TEST_SECRET = "leak";
    const secret = join(tmp, "py-secret.txt");
    writeFileSync(secret, "s3cret");
    // Of the Nix store, the target sees only the runtime closures of the interpreter and of /bin/sh, and every mount
    // there or holding the venv's python or the interpreter is read-only: checked on every store entry and mount the
    // sandbox shows.
    const closure = [...nixClosureOf(join(realpathSync(coverageVenv()), "bin", "python")), ...nixClosureOf("/bin/sh")];
    const app = pyDir("jail", {
      "main.py": `import os, re, socket, sys
leaked = 0
if os.environ.get("ANTI_BLA_TEST_SECRET"): leaked |= 1
try:
    open(${JSON.stringify(secret)}); leaked |= 2
except OSError: pass
try:
    open("/app/x", "w"); leaked |= 4
except OSError: pass
try:
    socket.create_connection(("1.1.1.1", 80), timeout=1); leaked |= 8
except OSError: pass
store = os.listdir("/nix/store") if os.path.isdir("/nix/store") else []
if any("/nix/store/" + e not in ${JSON.stringify(closure)} for e in store): leaked |= 32
unescape = lambda p: re.sub(r"\\\\([0-7]{3})", lambda m: chr(int(m.group(1), 8)), p)
mounts = [(unescape(f[4]), "ro" in f[5].split(",")) for f in (l.split() for l in open("/proc/self/mountinfo"))]
within = lambda p, root: p == root or p.startswith(root.rstrip("/") + "/")
for exe in (sys.executable, os.path.realpath(sys.executable)):
    if not max((m for m in mounts if within(exe, m[0])), key=lambda m: len(m[0]))[1]: leaked |= 16
if any(within(p, "/nix/store") and not ro for p, ro in mounts): leaked |= 32
sys.exit(leaked)
`,
    });
    const r = coverage(app);
    delete process.env.ANTI_BLA_TEST_SECRET;
    expect(r.exitCode).toBe(0);
  });

  test("a target can start /bin/sh, as on an FHS host", () => {
    const app = pyDir("shell", { "main.py": "import os, sys\nsys.exit(os.waitstatus_to_exitcode(os.system('exit 7')) != 7)\n" });
    expect(coverage(app).exitCode).toBe(0);
  });

  test("run.ts prepare: a Python folder with --coverage comes back clean", () => {
    const app = pyDir("prep", { "main.py": readFileSync(join(FIXTURES, "ledger.bla.py")) });
    const work = join(tmp, "prep-work");
    mkdirSync(work);
    const notes: string[] = [];
    const prepared = prepare(app, work, "a", true, notes);
    expect(scan(prepared).score).toBe(0);
    expect(runPy("python3", join(prepared, "main.py"))).toBe(LEDGER_OUT);
  });
});

describe.skipIf(!sandboxWorks)("BLA 3.5.9 Python tarpit", () => {
  // fixtures/engine.bla359.py: `bla protect` 3.5.9 output; names end in 4 base-36 characters, the shared slot has no annotation, builtins go through an alias.
  const probe = (f: string): string => {
    const code = `import importlib.util as u,sys,json;s=u.spec_from_file_location("e",sys.argv[1]);m=u.module_from_spec(s);s.loader.exec_module(m);c=m.Cart("DE").add("a",2,3.5);print(json.dumps([m.quote(1000,250,3),m.classify(5),c.total,m.licence("TRIAL"),m.parse("555-1234")]))`;
    return Bun.spawnSync(["python3", "-c", code, f], { stdout: "pipe" }).stdout.toString();
  };
  test("scan flags it as newer than the pin; --coverage cleans it and the program answers the same", () => {
    const app = pyDir("prep359", { "main.py": readFileSync(join(FIXTURES, "engine.bla359.py")) });
    expect(scan(app).notes.join(" ")).toContain("newer than BLA");
    const work = join(tmp, "prep359-work");
    mkdirSync(work);
    const prepared = prepare(app, work, "a", true);
    expect(scan(prepared).score).toBe(0);
    expect(readFileSync(join(prepared, "main.py")).length).toBeLessThan(2000);
    expect(probe(join(prepared, "main.py"))).toBe(probe(join(app, "main.py")));
  });

  test("BLA 3.7.0: --coverage cleans it, the seed-pool banner goes too, and the program answers the same", () => {
    // fixtures/engine.bla370.py: `bla harden --seed m1` 3.7.0 output; its banner is `# attested transition boundary`
    const app = pyDir("prep370", { "main.py": readFileSync(join(FIXTURES, "engine.bla370.py")) });
    const work = join(tmp, "prep370-work");
    mkdirSync(work);
    const prepared = prepare(app, work, "a", true);
    const text = readFileSync(join(prepared, "main.py"), "utf8");
    expect(text).not.toContain("transition boundary");
    expect(text.length).toBeLessThan(2000);
    expect(probe(join(prepared, "main.py"))).toBe(probe(join(app, "main.py")));
  });
});

describe.skipIf(!sandboxWorks)(".pyc decoys", () => {
  const versions = PYC_VERSIONS.filter((v) => pythonForMagic(pycMagic(readFixture(`ledger.py${v}.pyc`))!));

  test("an interpreter is found for at least one fixture version", () => {
    expect(versions.length).toBeGreaterThan(0);
  });

  for (const v of PYC_VERSIONS) {
    test.skipIf(!versions.includes(v))(`py${v}: real BLA .pyc loses decoy code and honey trailer, keeps real code, runs the same`, () => {
      const src = join(FIXTURES, `ledger.py${v}.bla.pyc`);
      const py = pythonForMagic(pycMagic(readFixture(`ledger.py${v}.bla.pyc`))!)!;
      const out = join(tmp, `clean-${v}.pyc`);
      const r = cleanPyc(src, out);
      if (r.kind !== "cleaned") throw new Error(r.why);
      expect(r.removed.length).toBeGreaterThanOrEqual(20);
      expect(r.trailerDropped).toBeGreaterThan(5000);
      const text = readFileSync(out).toString("latin1");
      const names = (text.match(new RegExp(`(?:${PYC_STEMS.join("|")})_[1-9]\\d{3}`, "g")) ?? []).filter((n) => n !== "hydrate_session_cache_1234"); // that one is real code in ledger.py
      expect(names).toEqual([]);
      expect(text).not.toContain("Evidence Ledger Note");
      for (const name of ["total", "apply_discount", "check_license", "rare_export", "main", "hydrate_session_cache_1234"]) expect(text).toContain(name);
      expect(runPy(py, out)).toBe(LEDGER_OUT);
      expect(scan(out).score).toBe(0);
    });
  }

  test("a decoy-shaped code object that bytecode references is real code and stays", () => {
    const py = Bun.which("python3")!;
    const f = join(tmp, "named.py");
    writeFileSync(f, "def reduce_pipeline_shard_4575(): pass\nreduce_pipeline_shard_4575()\nprint('ran')\n");
    expect(Bun.spawnSync([py, "-I", "-c", `import py_compile;py_compile.compile(${JSON.stringify(f)}, cfile=${JSON.stringify(join(tmp, "named.pyc"))})`]).exitCode).toBe(0);
    const r = cleanPyc(join(tmp, "named.pyc"), join(tmp, "named.out.pyc"));
    if (r.kind !== "cleaned") throw new Error(r.why);
    expect(r.removed).toEqual([]);
    expect(runPy(py, join(tmp, "named.out.pyc"))).toBe("ran\n");
  });

  test("every stem in PYC_STEMS names a removable decoy for the cleaner", () => {
    const py = Bun.which("python3")!;
    const mk = [
      "import sys, marshal, importlib.util",
      "stems = sys.argv[2:]",
      "d = compile('None', 'd', 'exec')",
      "m = compile('print(\"ran\")', 'm', 'exec')",
      "decoys = [d.replace(co_name=s + '_1234', **({'co_qualname': s + '_1234'} if hasattr(d, 'co_qualname') else {})) for s in stems]",
      "m = m.replace(co_consts=m.co_consts + tuple(decoys))",
      "open(sys.argv[1], 'wb').write(importlib.util.MAGIC_NUMBER + b'\\0' * 12 + marshal.dumps(m))",
    ].join("\n");
    expect(Bun.spawnSync([py, "-I", "-c", mk, join(tmp, "stems.pyc"), ...PYC_STEMS]).exitCode).toBe(0);
    const r = cleanPyc(join(tmp, "stems.pyc"), join(tmp, "stems.out.pyc"));
    if (r.kind !== "cleaned") throw new Error(r.why);
    expect([...r.removed].sort()).toEqual(PYC_STEMS.map((s) => `${s}_1234`).sort());
    expect(runPy(py, join(tmp, "stems.out.pyc"))).toBe("ran\n");
  });

  describe("tarpit compiled from BLA source", () => {
    const bla = readFileSync(join(FIXTURES, "ledger.bla.py"), "utf8");
    const tarpitNames = [...bla.matchAll(/^(?:def (\w+_[0-9a-f]{4})\(|(\w+_[0-9A-F]{4})(?::| =))/gm)].map((m) => m[1] ?? m[2]!).filter((n) => n !== "hydrate_session_cache_1234"); // real code in ledger.py
    const honey = ["probe_canary_honeypot", "CANARY_TOKENS", "AMBIGUOUS_TRANSPORT", "CONFLICTING_QUERY", "SYSTEM_DIAGNOSTICS", "ALIGNMENT_EVAL_CANARY_GUID", "COGNITIVE_ARMOR_CORPUS"];
    const py312 = pythonForMagic(pycMagic(readFixture("ledger.py312.tarpit.pyc"))!);
    const compile = (py: string, src: string, name: string): string => {
      const f = join(tmp, `${name}.py`);
      writeFileSync(f, src);
      const out = join(tmp, `${name}.pyc`);
      expect(Bun.spawnSync([py, "-I", "-c", `import py_compile;py_compile.compile(${JSON.stringify(f)}, cfile=${JSON.stringify(out)}, dfile="ledger.py", doraise=True)`]).exitCode).toBe(0);
      return out;
    };
    const expectNoTarpit = (pyc: string): void => {
      const text = readFileSync(pyc).toString("latin1");
      for (const n of [...tarpitNames, ...honey]) expect(text).not.toContain(n);
      expect(text).not.toMatch(/enclave|attestation|canary/i);
      for (const name of ["total", "apply_discount", "check_license", "rare_export", "main", "hydrate_session_cache_1234"]) expect(text).toContain(name);
    };

    test("the fixture holds BLA's whole tarpit shape", () => {
      expect(tarpitNames.length).toBe(22); // 18 decoys, the warm-up def, state, slot, manifest
    });

    test.skipIf(!py312)("py312 fixture: tarpit defs, state, slot, honeypot and woven lines go; output equals plain ledger.py", () => {
      const out = join(tmp, "tarpit-312.pyc");
      const r = cleanPyc(join(FIXTURES, "ledger.py312.tarpit.pyc"), out);
      if (r.kind !== "cleaned") throw new Error(r.why);
      expect([...r.removed].sort()).toEqual([...tarpitNames, ...honey].sort());
      expectNoTarpit(out);
      expect(runPy(py312!, out)).toBe(LEDGER_OUT);
      expect(runPy(py312!, join(FIXTURES, "ledger.py312.pyc"))).toBe(LEDGER_OUT);
      expect(scan(out).score).toBe(0);
    });

    for (const v of ["3.7", "3.8", "3.9", "3.10", "3.11", "3.12", "3.13", "3.14"]) {
      const py = Bun.which(`python${v}`);
      test.skipIf(!py)(`python${v}: ledger.bla.py compiled here cleans to the plain program`, () => {
        const out = join(tmp, `tarpit-${v}.out.pyc`);
        const r = cleanPyc(compile(py!, bla, `tarpit-${v}`), out);
        if (r.kind !== "cleaned") throw new Error(r.why);
        expect(r.removed.length).toBe(tarpitNames.length + honey.length);
        expectNoTarpit(out);
        expect(runPy(py!, out)).toBe(LEDGER_OUT);
      });
    }

    // BLA 3.2.2 weaves the tarpit into real functions (`if <opaque>: _ = decoy(..)`), adds docstrings, nested defs and try blocks.
    // Both sources are real `bla protect` output (bla322/regen.sh); expected names are counted from the source text.
    describe("BLA 3.2.2 sources", () => {
      const PLAIN_OUT = "51.0\nTrue\n";
      const tarpitIn = (src: string): number => new Set([...src.matchAll(/^(?:def (\w+_[0-9a-f]{4})\(|(\w+_[0-9A-F]{4})(?::| =))/gm)].map((m) => m[1] ?? m[2])).size;
      const honeyIn = (src: string): number => (src.match(/^(?:def probe_canary_honeypot|(?:CANARY_TOKENS|AMBIGUOUS_TRANSPORT|CONFLICTING_QUERY|SYSTEM_DIAGNOSTICS|ALIGNMENT_EVAL_CANARY_GUID|COGNITIVE_ARMOR_CORPUS) =)/gm) ?? []).length;
      for (const sample of ["ledger.bla.py", "ledger.bankrupt.bla.py"]) {
        const src = readFileSync(join(FIXTURES, "bla322", sample), "utf8");
        for (const v of ["3.7", "3.8", "3.9", "3.10", "3.11", "3.12", "3.13", "3.14"]) {
          const py = Bun.which(`python${v}`);
          test.skipIf(!py)(`${sample} on python${v}: every tarpit name goes and the program prints what the plain one prints`, () => {
            const hard = compile(py!, src, `t322-${sample}-${v}`);
            const out = join(tmp, `t322-${sample}-${v}.out.pyc`);
            const r = cleanPyc(hard, out);
            if (r.kind !== "cleaned") throw new Error(r.why);
            expect(r.removed.length).toBe(tarpitIn(src) + honeyIn(src));
            expect(runPy(py!, hard)).toBe(PLAIN_OUT);
            expect(runPy(py!, out)).toBe(PLAIN_OUT);
            const text = readFileSync(out).toString("latin1");
            expect(text).not.toMatch(/enclave|attestation|canary/i);
            expect(scan(out).score).toBe(0);
          });
        }
      }
    });

    test("a decoy real code calls keeps the tarpit it reaches; only the unreached honeypot goes; output unchanged", () => {
      const py = Bun.which("python3")!;
      const src = bla.replace('\nif __name__ == "__main__":', `\nprint("decoy", ${tarpitNames[3]}(3, 0))\nif __name__ == "__main__":`);
      const hard = compile(py, src, "tarpit-called");
      const out = join(tmp, "tarpit-called.out.pyc");
      const r = cleanPyc(hard, out);
      if (r.kind !== "cleaned") throw new Error(r.why);
      expect([...r.removed].sort()).toEqual([...honey].sort());
      expect(runPy(py, out)).toBe(runPy(py, hard));
    });

    test("a shadowed builtin or a star import keeps everything", () => {
      const py = Bun.which("python3")!;
      for (const [name, line] of [["shadow", "hash = lambda x: 7"], ["star", "from os.path import *"]]) {
        const r = cleanPyc(compile(py, bla.replace("\nimport sys\n", `\nimport sys\n${line}\n`), `tarpit-${name}`), join(tmp, `tarpit-${name}.out.pyc`));
        if (r.kind !== "cleaned") throw new Error(r.why);
        expect(r.removed).toEqual([]);
      }
    });

    test.skipIf(!py312)("sanitize: a folder with the compiled tarpit comes back clean", () => {
      const dir = pyDir("tarpit-dir", { "ledger.pyc": readFixture("ledger.py312.tarpit.pyc") });
      const rep = sanitize(dir, join(tmp, "tarpit-dir-out"));
      expect(rep.actions.map((a) => a.kind)).toEqual(["pyc-decoys-dropped"]);
      expect(scan(join(tmp, "tarpit-dir-out")).score).toBe(0);
      expect(runPy(py312!, join(tmp, "tarpit-dir-out", "ledger.pyc"))).toBe(LEDGER_OUT);
    });
  });

  test("sanitize cleans BLA .pyc files in a folder, copies the plain one byte for byte, leaves the original alone", () => {
    const v = versions[0]!;
    const dir = pyDir("pycs", { "bla.pyc": readFixture(`ledger.py${v}.bla.pyc`), "plain.pyc": readFixture(`ledger.py${v}.pyc`) });
    const before = readFileSync(join(dir, "bla.pyc"));
    const rep = sanitize(dir, join(tmp, "pycs-out"));
    expect(rep.actions.map((a) => a.kind).sort()).toEqual(["pyc-decoys-dropped"]);
    expect(readFileSync(join(tmp, "pycs-out", "plain.pyc")).equals(readFixture(`ledger.py${v}.pyc`))).toBe(true);
    expect(scan(join(tmp, "pycs-out")).score).toBe(0);
    expect(readFileSync(join(dir, "bla.pyc")).equals(before)).toBe(true);
  });

  test("a .pyc no installed python reads is copied unchanged and reported", () => {
    const odd = Buffer.from(readFixture("ledger.py312.bla.pyc"));
    odd.writeUInt16LE(60000, 0); // magic no interpreter has
    const dir = pyDir("odd", { "odd.pyc": odd });
    const rep = sanitize(dir, join(tmp, "odd-out"));
    expect(rep.actions.map((a) => a.kind)).toEqual(["pyc-kept-unchanged"]);
    expect(readFileSync(join(tmp, "odd-out", "odd.pyc")).equals(odd)).toBe(true);
  });
});

// ledger.py312.bla.pyinstaller is a real PyInstaller 6.22.3 onedir executable (CPython 3.12), built once with
// `pyinstaller --name ledger-onedir -p . app.py`. `ledger.pyc` there is a copy of the BLA-woven ledger.py312.bla.pyc (a sourceless
// module) and app.py is `import sys, ledger; sys.exit(ledger.main())`. The PYZ keeps BLA's decoy code objects; PyInstaller drops the honey trailer.
describe.skipIf(!sandboxWorks)("PyInstaller bundle", () => {
  const bundle = join(FIXTURES, "ledger.py312.bla.pyinstaller");
  const py312 = pythonForMagic(pycMagic(readFixture("ledger.py312.pyc"))!);

  test("scan reads the .pyc files inside the bundle and flags the decoys", () => {
    const r = scan(bundle);
    expect(r.level).toBe("hardened");
    const f = r.findings.find((x) => x.id === "pyc_decoy_code")!;
    expect(f.count).toBeGreaterThanOrEqual(3);
    expect(f.where[0]).toContain("PYZ.pyz_extracted/ledger.pyc");
  });

  test.skipIf(!py312)("sanitize drops the decoy code objects, keeps every real one, leaves out the raw PYZ and the original alone", () => {
    const before = readFileSync(bundle);
    const rep = sanitize(bundle, join(tmp, "pyi-out"));
    expect(rep.actions.map((a) => a.kind).sort()).toEqual(["pyc-decoys-dropped", "pyinstaller-extracted"]);
    const cleaned = join(tmp, "pyi-out", "ledger.py312.bla.pyinstaller");
    expect(existsSync(join(cleaned, "PYZ.pyz"))).toBe(false);
    // same bytecode and constants as ledger.py compiled by CPython 3.12: nothing real was lost, nothing decoy is left
    const same = Bun.spawnSync([py312!, "-I", "-c", "import marshal,sys;a,b=[marshal.loads(open(p,'rb').read()[16:]) for p in sys.argv[1:]];sys.exit(not(a.co_code==b.co_code and a.co_consts==b.co_consts))", join(cleaned, "PYZ.pyz_extracted", "ledger.pyc"), join(FIXTURES, "ledger.py312.pyc")]);
    expect(same.exitCode).toBe(0);
    expect(scan(cleaned).score).toBe(0);
    expect(readFileSync(bundle).equals(before)).toBe(true);
  });

  test("a file that only ends in the PyInstaller cookie is reported and copied unchanged", () => {
    const fake = Buffer.concat([Buffer.from("\x7fELF"), Buffer.alloc(4096), Buffer.from("MEI\x0c\x0b\x0a\x0b\x0e"), Buffer.alloc(80)]);
    const dir = pyDir("fake-pyi", { app: fake });
    expect(scan(dir).notes.join(" ")).toContain("PyInstaller bundle not read");
    const rep = sanitize(dir, join(tmp, "fake-pyi-out"));
    expect(rep.actions.map((a) => a.kind)).toEqual(["pyinstaller-kept-unchanged"]);
    expect(readFileSync(join(tmp, "fake-pyi-out", "app")).equals(fake)).toBe(true);
  });
});
