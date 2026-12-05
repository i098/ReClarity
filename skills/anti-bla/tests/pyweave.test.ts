import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inlineWovenDecodes } from "../scripts/lib/pyweave.ts";
import { cutPySourcePreamble } from "../scripts/lib/pysrc.ts";

// `ledger.bla380.py`: BLA 3.8.0 `bankrupt` protect of `ledger.py` (seed r1xabc). Its decoder calls sit in the customer code,
// so the preamble cut refused the file and the copy stayed unchanged (benchmark format `ledger.py`, 10 of 10 runs).
const FX = join(import.meta.dir, "fixtures");
const latin1 = (name: string): string => readFileSync(join(FX, name), "latin1");

describe("BLA 3.8.0 Python woven decoders", () => {
  test("decoder calls in the customer code are inlined, and the preamble cut gives the unhardened ledger.py byte for byte", () => {
    const inlined = inlineWovenDecodes(latin1("ledger.bla380.py"));
    expect(inlined).toBeDefined();
    expect(inlined).not.toContain("_scope_router_decode_utf8_segment_maxz(\"");
    expect(cutPySourcePreamble(inlined!)).toBe(latin1("ledger.py"));
  });

  test("a file without the 3.8.0 decoder shape is left alone", () => {
    expect(inlineWovenDecodes(latin1("ledger.py"))).toBeUndefined();
  });
});
