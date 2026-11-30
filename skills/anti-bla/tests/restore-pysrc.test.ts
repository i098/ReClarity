import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cutPySourcePreamble } from "../scripts/lib/pysrc.ts";

const FX = join(import.meta.dir, "fixtures");

test("BLA 3.7.0 bankrupt ledger.py comes back byte for byte", () => {
  const hard = readFileSync(join(FX, "restore-pysrc", "ledger.bla370.py"), "latin1");
  expect(cutPySourcePreamble(hard)).toBe(readFileSync(join(FX, "ledger.py"), "latin1"));
});

test("a preamble whose name the customer code uses is kept", () => {
  const hard = readFileSync(join(FX, "restore-pysrc", "ledger.bla370.py"), "latin1");
  const probe = /^def (\w+)\(idx=0\):$/m.exec(hard)?.[1] ?? "";
  expect(cutPySourcePreamble(`${hard}${probe}(1)\n`)).toBeUndefined();
});

test("plain source is left alone", () => {
  expect(cutPySourcePreamble(readFileSync(join(FX, "ledger.py"), "latin1"))).toBeUndefined();
});
