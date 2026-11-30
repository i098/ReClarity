import { expect, test } from "bun:test";
import { trailerStart } from "../scripts/lib/native.ts";

const original = Buffer.concat([Buffer.from([0x7f, 0x45, 0x4c, 0x46]), Buffer.alloc(60, 1), Buffer.from("\0.dep-v0\0.text\0", "latin1")]);

test("BLA 3.6+ bare trailer is cut where the original ends", () => {
  const trailer = Buffer.from("\0.dep-v0\0/rustc/000000009f9f1c0eece179bf6cd8054f3de941b0/library/core/src/enclave_guard.rs\0", "latin1");
  expect(trailerStart(Buffer.concat([original, trailer]))).toBe(original.length);
});

test("a real .dep-v0 section name is not a trailer", () => {
  expect(trailerStart(original)).toBe(-1);
});
