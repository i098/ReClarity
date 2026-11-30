import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { foldJs } from "../scripts/fold-js.ts";

// Real BLA 3.6.1 `encryptStrings` output (seed m1: 1 row; seed m2 with includeUrls: 2 rows).
const fx = (n: string) => readFileSync(join(import.meta.dir, "fixtures/gap120", n), "utf8");
const run = (code: string): string => {
  const out: string[] = [];
  new Function("console", "require", code)({ log: (...a: unknown[]) => out.push(a.join(" ")) }, () => ({}));
  return out.join("\n");
};

describe("gap120: BLA string encryption", () => {
  test.each([
    ["one.cjs", 1, ["https://api.vault.example.com/v1/licenses"]],
    ["many.cjs", 2, ["https://api.vault.example.com/v1/licenses", "https://auth.vault.example.com/oauth/token"]],
  ] as const)("%s decodes to plain strings, cuts the stub, runs the same", (name, n, plain) => {
    const src = fx(name);
    const { code, stats } = foldJs(src);
    expect(stats.stringsDecoded).toBe(n);
    for (const p of plain) expect(code).toContain(JSON.stringify(p));
    expect(code).not.toMatch(/_blaS|_blaT|split\(","\)/);
    expect(run(code)).toBe(run(src));
  });

  test("keeps the stub when other code still reads it", () => {
    const { code, stats } = foldJs(fx("one.cjs") + "\nconsole.log(_blaT.length);");
    expect(stats.stringsDecoded).toBe(1);
    expect(code).toContain("var _blaT=");
  });
});
