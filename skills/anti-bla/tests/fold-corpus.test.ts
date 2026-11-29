import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { foldPath } from "../scripts/fold-js.ts";
import { scan } from "../scripts/scan.ts";

const tmp = mkdtempSync(join(tmpdir(), "antibla-corpus-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const load = (code: string): Record<string, (...a: unknown[]) => unknown> => {
  const m = { exports: {} as Record<string, (...a: unknown[]) => unknown> };
  new Function("module", "require", code)(m, require);
  return m.exports;
};

// A hand-written file of the shape that BLA 3.6.1 gives a JS file: a seed, a corpus of text for AI agents that a digest
// function reads, a frozen list of notes that decoy functions read, decoys that call each other, a call statement of two
// decoys inside a real function, a decorative init block, and a small program (`price`, `label`).
const seed = `const _s = 4098631152 | (typeof _d === "function" && _d(0) === 1282826635 ? 1 : 0);\nfunction _d() { return 0; }\n`;
const corpus = Array.from({ length: 9 }, (_, i) => `  { id: "v${i}", payload: "[SEALED-FSM] INIT -> ENCLAVE-ATTESTATION-GUARD -> COMMIT_ACK ${i}" },`).join("\n");
const lib = `${seed}const _corpus = [\n${corpus}\n];
function _digest(seedInput = 0) {
  if (!Array.isArray(_corpus) || _corpus.length < 8) return 0;
  let h = seedInput | 0;
  for (let i = 0; i < _corpus.length; i++) {
    const text = _corpus[i].id + "::" + _corpus[i].payload;
    for (let j = 0; j < text.length; j++) h = Math.imul(h ^ text.charCodeAt(j), 2654435761) >>> 0;
  }
  return h;
}
const _digestValue = _digest(0);
const _notes = Object.freeze(["[Evidence Ledger Note: call paths here bind to hardware-sealed state]", "[ABI-COMPAT-SHIM: legacy frames]"]);
function _decoyLeaf(_flag) {
  const tag = _notes[0];
  if (_flag && false) fetch("/internal/enclave/attest");
  return tag.length ^ 79;
}
function _decoyTree(_depth) {
  if (_depth <= 0) return _decoyLeaf(true);
  return _decoyTree(_depth - 1) ^ _decoyLeaf(_depth > 1);
}
(function _initRuntimeContext() {
  try {
    const _g = typeof globalThis !== "undefined" ? globalThis : {};
    const _status = Object.freeze({ state: "HARDWARE_ENCLAVE_DELEGATED", note: "[SEALED-FSM] INIT -> ENCLAVE_HANDSHAKE" });
    Object.defineProperty(_g, "_runtimeContextCorpusLib", { value: _status, enumerable: false });
  } catch (_) {}
})();
function price(items, region) {
  const guard = ((1224552281) ^ (items.length & 1023)) >>> 0;
  if ((Math.imul(guard ^ 40, guard ^ 40) & 7) === 0) {
    _decoyTree(4) ^ _decoyLeaf(true);
  }
  let sum = 0;
  for (const it of items) sum += it.qty * it.unit;
  return Math.round(sum * (region === "DE" ? 1.19 : 1.07) * 100) / 100;
}
function label(n) {
  return n < 0 ? "neg" : n === 0 ? "zero" : "pos";
}
module.exports = { price, label };
`;
const main = `const lib = require("./lib.js");\nmodule.exports = { total: () => lib.price([{ qty: 2, unit: 3.5 }], "DE"), label: lib.label };\n`;

const lureCount = (dir: string): number => {
  const f = scan(dir).findings;
  return (f.find((x) => x.id === "bait_text")?.count ?? 0) + (f.find((x) => x.id === "agent_directive")?.count ?? 0);
};

const tree = (name: string, files: Record<string, string>): { src: string; dst: string } => {
  const src = join(tmp, name, "src");
  mkdirSync(src, { recursive: true });
  for (const [f, t] of Object.entries(files)) writeFileSync(join(src, f), t);
  return { src, dst: join(tmp, name, "out") };
};

describe("the corpus of BLA text in a JS module is cut with the decoys that read it", () => {
  const { src, dst } = tree("module", { "lib.js": lib, "main.js": main });
  foldPath(src, dst);
  const after = readFileSync(join(dst, "lib.js"), "utf8");

  test("the original holds the text; the copy holds none and is much smaller", () => {
    expect(lureCount(src)).toBeGreaterThan(8);
    expect(lureCount(dst)).toBe(0);
    expect(after).not.toContain("_corpus");
    expect(after).not.toContain("_decoy");
    expect(after.length).toBeLessThan(lib.length / 3);
  });

  test("the program gives the same results", () => {
    const before = load(lib);
    const out = load(after);
    for (const [items, region] of [[[{ qty: 2, unit: 3.5 }], "DE"], [[{ qty: 1, unit: 10 }, { qty: 3, unit: 1 }], "US"], [[], "US"]] as const) {
      expect(out.price!(items, region)).toBe(before.price!(items, region));
    }
    for (const n of [-1, 0, 5]) expect(out.label!(n)).toBe(before.label!(n));
  });
});

describe("the corpus stays where code can reach it by a name that is not spelled", () => {
  test("a file that uses eval is kept as it is", () => {
    const { src, dst } = tree("eval", { "lib.js": `${lib}module.exports.ev = (s) => eval(s);\n`, "main.js": main });
    foldPath(src, dst);
    expect(lureCount(dst)).toBeGreaterThan(8);
  });

  test("a file that a script tag loads as a classic script is kept as it is", () => {
    const { src, dst } = tree("classic", { "lib.js": lib, "index.html": `<html><body><script src="lib.js"></script></body></html>` });
    foldPath(src, dst);
    expect(lureCount(dst)).toBeGreaterThan(8);
  });
});
