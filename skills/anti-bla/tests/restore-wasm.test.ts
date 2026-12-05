import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanWasm, parseExports, parseSections } from "../scripts/lib/wasm.ts";
import { sanitize } from "../scripts/sanitize.ts";
import { wasmCustom } from "./fixtures/make.ts";

const FX = join(import.meta.dir, "fixtures");
const code = (b: Buffer) => parseSections(b)?.find((s) => s.id === 10)?.raw;

describe("wasm flower blocks (BLA 3.7 bankrupt)", () => {
  // BLA 3.7.0 `protect tiny.wasm --seed s1 --intensity bankrupt`, decoy sections and alias exports already dropped.
  const hard = readFileSync(join(FX, "restore-wasm/flowers.s1.wasm"));
  const want = readFileSync(join(FX, "tiny.wasm"));

  test("restores the code section byte for byte and keeps behaviour", () => {
    const c = cleanWasm(hard);
    expect(c?.flowerBlocks).toBe(8);
    const out = c?.buffer ?? Buffer.alloc(0);
    expect(code(out)).toEqual(code(want));
    const fns = Object.values(new WebAssembly.Instance(new WebAssembly.Module(new Uint8Array(out))).exports).map((f) => (typeof f === "function" ? f(6, 7) : undefined));
    expect(fns.sort()).toEqual([13, 42]);
  });

  test("leaves a clean module alone", () => {
    expect(cleanWasm(want)).toBeUndefined();
  });
});

describe("wasm 3.8 shield (bla harden --intensity bankrupt, 2 seeds)", () => {
  const want = readFileSync(join(FX, "tiny.wasm"));
  const seeds = ["r1x1", "r2x2"];
  /** Gunzips the hardened module into `sub` of a fresh folder (with the summary of `bla harden` at the top when `summary` is set), sanitizes the folder and returns the clean module and the action detail. */
  function clean(seed: string, summary: string | undefined, glue?: string, sub = "") {
    const root = mkdtempSync(join(tmpdir(), "antibla-wasm-"));
    const dir = join(root, "in");
    try {
      mkdirSync(join(dir, sub), { recursive: true });
      writeFileSync(join(dir, sub, "tiny.wasm"), Bun.gunzipSync(readFileSync(join(FX, `restore-wasm/bla380-${seed}/tiny.wasm.gz`))));
      if (summary) writeFileSync(join(dir, "bla-harden-summary.json"), summary);
      if (glue) writeFileSync(join(dir, "glue.js"), glue);
      const out = join(root, "out");
      const report = sanitize(dir, out);
      return { out: readFileSync(join(out, sub, "tiny.wasm")), detail: report.actions.find((a) => a.kind === "wasm-decoys-dropped")?.detail ?? "" };
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
  const summaryOf = (seed: string) => readFileSync(join(FX, `restore-wasm/bla380-${seed}/bla-harden-summary.json`), "utf8");
  const exportNames = (b: Buffer) => parseExports(parseSections(b)?.find((s) => s.id === 7)?.payload ?? Buffer.alloc(0))?.map((e) => e.name);

  test.each(seeds)("seed %s: with the summary next to the file the module is the unhardened file byte for byte", (seed) => {
    const c = clean(seed, summaryOf(seed));
    expect(c.out.equals(want)).toBe(true);
    const ex = new WebAssembly.Instance(new WebAssembly.Module(new Uint8Array(c.out))).exports;
    expect([ex.add, ex.mul].map((f) => (typeof f === "function" ? f(6, 7) : undefined))).toEqual([13, 42]);
    expect(c.detail).toContain("2 export names restored");
  });

  test.each(seeds)("seed %s: without a summary the seeded sections and flowers go, the BLA export names stay and the report says so", (seed) => {
    const c = clean(seed, undefined);
    expect(parseSections(c.out)?.map((s) => s.id)).toEqual([1, 3, 7, 10]);
    expect(code(c.out)).toEqual(code(want));
    expect(exportNames(c.out)?.every((n) => n.startsWith("ops_"))).toBe(true);
    expect(c.out.equals(want)).toBe(false);
    expect(c.detail).toContain("stays changed: 2 export names that BLA renamed");
  });

  test("a summary in a folder above the module restores it by relative path", () => {
    const c = clean("r1x1", summaryOf("r1x1").replace('"relativePath": "tiny.wasm"', '"relativePath": "sub/tiny.wasm"'), undefined, "sub");
    expect(c.out.equals(want)).toBe(true);
  });

  test("a summary entry of another kind, or that glue already names, restores nothing", () => {
    const wrongKind = clean("r1x1", summaryOf("r1x1").replaceAll('"function"', '"memory"'));
    expect(exportNames(wrongKind.out)?.every((n) => n.startsWith("ops_"))).toBe(true);
    const renamed = JSON.parse(summaryOf("r1x1")).artifacts[0].wasmExportRenames[0].to;
    const named = clean("r1x1", summaryOf("r1x1"), `instance.exports.${renamed}(1, 2)`);
    expect(exportNames(named.out)).toContain(renamed);
  });

  test("a custom section with a seeded name but another payload stays", () => {
    const own = Buffer.concat([want, wasmCustom("runtime.diag.ab12", Buffer.from("mine")), wasmCustom("vendor.attest.ab12.0", Buffer.from("mine"))]);
    expect(cleanWasm(own)).toBeUndefined();
  });
});
