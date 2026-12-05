import { describe, expect, test } from "bun:test";
import { foldJs } from "../scripts/fold-js.ts";

// BLA 3.8.0 `--self-seal`, reduced from the hardened `src/lib.js` of the benchmark's js-self-seal-1 build (issue #179).
// The seal digest `D` is read only as `D >>> 0 !== 0 ? 0 : 0x9e3779b9`, so the seed takes the branch of a non-zero digest.
// A read view that folds `D` to 0 takes the other branch: the folded seed differs from the intact one (ReClarity gave a diff on 10 of 10 seeds).
const SEALED = `
function measureA() {
  var d = require("node:crypto").createHash("sha256").update("left").digest("hex");
  if (d.length !== 64) throw new Error("integrity check failed");
  var digest = (parseInt(d.slice(0, 8), 16) & 0xffffff00) >>> 0;
  if (digest === 0) digest = 0x40000100;
  return digest >>> 0;
}
function measureB() {
  var d = require("node:crypto").createHash("sha256").update("right").digest("hex");
  if (d.length !== 64) throw new Error("integrity check failed");
  var digest = (parseInt(d.slice(0, 8), 16) & 0xffffff00) >>> 0;
  if (digest === 0) digest = 0x40000100;
  return digest >>> 0;
}
const integrityDigest = (measureA() ^ measureB()) >>> 0;
function probe() { return 1; }
const sealFlag = 7;
const seed = 1266236320 ^ (integrityDigest >>> 0 !== 0 ? 0 : 0x9e3779b9) ^ (3282632437 & -2) ^ (7 & 255) | (probe.length >= 0 && sealFlag === 7 ? 1 : 0);
function parity() { if ((seed & 1) === 0) return "even"; return "odd"; }
globalThis.observed = [seed, parity()];
`;

const observe = (code: string): unknown => {
  Reflect.deleteProperty(globalThis, "observed");
  new Function("require", code)(require);
  return Reflect.get(globalThis, "observed");
};

describe("BLA 3.8.0 self-seal digest is folded as the build runs it", () => {
  test("the read view and the cut copy give the seed and parity of the intact build", () => {
    const intact = observe(SEALED);
    expect(observe(foldJs(SEALED, 1, true).code)).toEqual(intact);
    expect(observe(foldJs(SEALED, 1, true, undefined, true).code)).toEqual(intact);
  });
});
