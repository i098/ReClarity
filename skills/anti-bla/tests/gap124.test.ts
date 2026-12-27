// Fixture: tests/fixtures/gap124/ is real BLA 3.6.1 `bla harden . --seed m1 --sidecar-entangle` output (the `.bla-hardened` mirror) of a
// Python-only project: loader.py reads data.sqlite and eng.pyc. With no JS entry, BLA puts its load-time sidecar checks in loader.py:
// one preamble (hashes eng.pyc) and one loader hook each for data.sqlite and eng.pyc.
import { afterAll, describe, expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cutPySidecar } from "../scripts/lib/gap124.ts";
import { pycMagic, pythonForMagic } from "../scripts/lib/pybox.ts";
import { sanitize } from "../scripts/sanitize.ts";
import { scan } from "../scripts/scan.ts";
import { FIXTURES, sandboxWorks } from "./fixtures/make.ts";

const SRC = join(FIXTURES, "gap124");
const magic = pycMagic(readFileSync(join(SRC, "eng.pyc")));
const python = magic === undefined ? undefined : pythonForMagic(magic);
const tmp = mkdtempSync(join(tmpdir(), "antibla-gap124-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
/** Output of the plain (not hardened) loader.py. */
const PLAIN = "sqlite 15\npyc 14\n";

const run = (dir: string): { out: string; err: string; code: number | null } => {
  const p = Bun.spawnSync([python ?? "python3", "-I", join(dir, "loader.py")], { stdout: "pipe", stderr: "pipe", env: { PYTHONHASHSEED: "0" } });
  return { out: p.stdout.toString(), err: p.stderr.toString(), code: p.exitCode };
};
const flipped = (name: string): string => {
  const d = join(tmp, `flip-${name}`);
  cpSync(SRC, d, { recursive: true });
  const b = readFileSync(join(d, name));
  b[b.length - 1] = (b[b.length - 1] ?? 0) ^ 1;
  writeFileSync(join(d, name), b);
  return d;
};

describe.skipIf(!python)("BLA Python load-time sidecar hooks (issue #124)", () => {
  test("the hardened build runs; a flipped byte in a hashed sibling trips the hook", () => {
    expect(run(SRC).out).toBe(PLAIN);
    for (const sib of ["eng.pyc", "data.sqlite"]) {
      const r = run(flipped(sib));
      expect(r.code).not.toBe(0);
      expect(r.err).toContain("integrity binding mismatch");
    }
  });

  test("scan flags the hooks; the clean copy has them cut and prints what the hardened build prints", () => {
    expect(scan(SRC).findings.find((f) => f.id === "sidecar_seal")?.count).toBe(1);
    const out = join(tmp, "clean");
    const rep = sanitize(SRC, out);
    // the preamble, plus a `def` and its `try:` call for each of the two loader hooks
    expect(rep.actions.some((a) => a.detail?.startsWith("5 BLA sidecar load-time check blocks cut"))).toBe(true);
    // the cleaning changed a hashed sibling, so without the cut the copy raises. A .pyc is parsed only inside the sandbox: without one, eng.pyc stays as it is
    const changed = (name: string): boolean => !readFileSync(join(out, name)).equals(readFileSync(join(SRC, name)));
    expect(changed("data.sqlite")).toBe(true);
    expect(changed("eng.pyc")).toBe(sandboxWorks);
    expect(run(out).out).toBe(PLAIN);
    expect(scan(out).findings.some((f) => f.id === "sidecar_seal")).toBe(false);
  });
});

test("cutPySidecar leaves Python without BLA's hooks unchanged", () => {
  const src = 'try:\n    x = 1\nexcept Exception:\n    raise RuntimeError("integrity binding mismatch")\ndef f():\n    return 2\n';
  expect(cutPySidecar(src)).toEqual({ code: src, cut: 0 });
});

test("cutPySidecar removes BLA sidecar check blocks with CRLF line endings", () => {
  const digest = "0".repeat(64);
  const src = [
    "try:",
    `    _sc_expected_deadbeef = "${digest}"`,
    '    raise RuntimeError("integrity binding mismatch")',
    "except Exception:",
    "    pass",
    "def _installSqliteSidecarLoaderHook_deadbeef():",
    "    return None",
    "try:",
    "    _installSqliteSidecarLoaderHook_deadbeef()",
    "finally:",
    "    del _installSqliteSidecarLoaderHook_deadbeef",
    'print("ok")',
  ].join("\r\n") + "\r\n";
  expect(cutPySidecar(src)).toEqual({ code: 'print("ok")\r\n', cut: 3 });
});
