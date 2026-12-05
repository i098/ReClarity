import { describe, expect, test } from "bun:test";
import { cleanEvm } from "../scripts/lib/evm.ts";
import { readFixture } from "./fixtures/make.ts";

// BLA 3.8.0 pads `bankrupt` EVM with STOP (0x00), not JUMPDEST. The benchmark's js-self-seal app.evm had a 4,190,208 B file
// with 4,189,196 zero bytes before BLA's trailer, and the clean copy kept them (ReClarity gave `changed` on 10 of 10 runs).
// Cutting that run gives the original code, byte for byte.
const BANKRUPT_TOTAL = 4_190_208;

describe("EVM filler", () => {
  test("a STOP run of bankrupt filler before BLA's trailer is removed and the code comes back byte for byte", () => {
    const plain = readFixture("app.evm");
    const trailer = readFixture("app.bla.evm").subarray(plain.length);
    const filler = BANKRUPT_TOTAL - plain.length - trailer.length;
    const c = cleanEvm(Buffer.concat([plain, Buffer.alloc(filler, 0x00), trailer]))!;
    expect(c.fillerBytes).toBe(filler);
    expect(c.buffer.equals(plain)).toBe(true);
  });

  test("a short run of STOP bytes before the trailer is real code and is kept", () => {
    const plain = readFixture("app.evm");
    const trailer = readFixture("app.bla.evm").subarray(plain.length);
    const c = cleanEvm(Buffer.concat([plain, Buffer.alloc(16, 0x00), trailer]))!;
    expect(c.fillerBytes).toBe(0);
    expect(c.buffer.length).toBe(plain.length + 16);
  });
});
