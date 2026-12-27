import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cutPySourcePreamble } from "../scripts/lib/pysrc.ts";
import { inlineWovenDecodes } from "../scripts/lib/pyweave.ts";
import { sanitize } from "../scripts/sanitize.ts";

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

test("sanitize writes decoded woven calls when no preamble is cut (#285)", () => {
  const dir = mkdtempSync(join(tmpdir(), "antibla-285-"));
  try {
    const src = join(dir, "app.py");
    writeFileSync(src, [
      "import builtins as _b",
      "_KEY = 0x10 | 1",
      "def _dec(_h=\"\", _k=0):",
      "    return bytes(_x ^ (((_KEY ^ _k) + _i * 7) & 255) for _i, _x in enumerate(bytes.fromhex(_h))).decode(\"utf-8\")",
      "MSG = _dec(\"7a777e7e7d32657d607e76\", 3)",
      "print(MSG)",
      "",
    ].join("\n"));
    const raw = readFileSync(src, "latin1");
    const inlined = inlineWovenDecodes(raw);
    expect(inlined).toBeDefined();
    expect(cutPySourcePreamble(inlined!)).toBeUndefined();
    const r = sanitize(src, join(dir, "out"));
    const out = readFileSync(join(dir, "out", "app.py"), "latin1");
    expect(out).toBe(inlined!);
    expect(out).not.toContain("_dec(\"7a777e7e7d32657d607e76\", 3)");
    expect(r.actions.some((a) => a.kind === "copied" && a.path === src && a.detail?.includes("inlined"))).toBe(true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
