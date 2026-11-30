import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { foldJs } from "../scripts/fold-js.ts";
import { foldWeave } from "../scripts/lib/gap123.ts";
import { parseJs } from "../scripts/lib/js.ts";

const holder = (calls: string) => `function H(_flag, _p) {
  const a0 = { x: { x: 1 }, y: { y: 2 } };
  const a1 = _flag ? a0?.x : a0?.y;
  const a2 = _flag ? a1?.x : a1?.y;
  return a2 ?? 0;
}
module.exports = () => ${calls};`;
const run = (code: string): unknown => {
  const m = { exports: (): unknown => 0 };
  new Function("module", code)(m);
  return m.exports();
};

describe("weave behind a call parameter (issue #123)", () => {
  test("folds the pyramid when every call passes the same literal, output unchanged", () => {
    const src = holder("H(true, 1) + H(true, 2)");
    const r = foldWeave(src, parseJs(src));
    expect(r).toMatchObject({ folded: 2, kept: 0 });
    expect(r.code).not.toContain("_flag ?");
    expect(run(r.code)).toBe(run(src));
  });

  test("picks the false arm for a falsy literal", () => {
    const src = holder("H(0, 1)");
    const r = foldWeave(src, parseJs(src));
    expect(r.code).toContain("const a1 = a0?.y");
    expect(run(r.code)).toBe(run(src));
  });

  test("keeps and counts the links when call sites differ or the holder escapes", () => {
    for (const calls of ["H(true) + H(false)", "H(x > 2)", "[H].length + H(true)"]) {
      const src = `var x = 3;\n${holder(calls)}`;
      const r = foldWeave(src, parseJs(src));
      expect(r).toMatchObject({ code: src, folded: 0, kept: 2 });
    }
  });

  test("real BLA 3.6.1 sample: call sites pass `_depth > 2`, so the fold report counts the kept links", () => {
    const src = new TextDecoder().decode(Bun.gunzipSync(readFileSync(join(import.meta.dir, "fixtures/gap123/main.bla361.js.gz"))));
    const r = foldJs(src);
    expect(r.stats.weave).toEqual({ folded: 0, kept: 28 });
  });
});
