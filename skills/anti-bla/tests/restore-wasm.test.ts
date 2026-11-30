import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanWasm, parseSections } from "../scripts/lib/wasm.ts";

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
