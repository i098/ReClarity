import { expect, test } from "bun:test";
import { foldJs } from "../scripts/fold-js.ts";
import { mbaNote } from "../scripts/lib/gap122.ts";

// shape of BLA 3.6.1 hard-base app.js after the top-level fold (fixtures/js/hard-base)
const src = `const T = 0x4f | 1;
function add(p) {
  const A = ((-778169095) ^ (typeof p === "string" ? (p.length & 1023) << 8 : typeof p === "number" ? (p & 255) << 8 : 0)) >>> 0;
  const B = (-778169095);
  let r = (Math.imul(A ^ 92, A ^ 92) & 7) === 0 ? 1 : 2;
  if ((Math.imul(B ^ 4, B ^ 4) & 7) === 1) r += 10;
  r += (Math.imul(A ^ 3, A) >>> 20) & 1 ? 100 : 0; // reads high bits: must stay
  return r + (T & 1);
}
module.exports = { add };`;

const run = (code: string) => {
  const m = { exports: {} as { add: (p: unknown) => number } };
  new Function("module", code)(m);
  return [0, 7, 255, "abc", "x".repeat(900)].map((p) => m.exports.add(p));
};

test("local Math.imul MBA predicates on literal seeds fold, behaviour kept", () => {
  const { code } = foldJs(src);
  expect(code.match(/\(Math\.imul\((A|B) \^ \d+, \1 \^ \d+\) & 7\)/g)).toBeNull();
  expect(code).toContain("Math.imul(A ^ 3, A) >>> 20");
  expect(run(code)).toEqual(run(src));
  expect(mbaNote("f.js", code)).toBeUndefined();
});

test("an unfolded form is named with its count and file", () => {
  expect(mbaNote("f.js", "if ((Math.imul(z ^ 1, z ^ 1) & 7) === 0) f();")).toBe("f.js: 1 Math.imul predicate forms not folded");
});
