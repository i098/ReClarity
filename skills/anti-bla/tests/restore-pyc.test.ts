import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanPyc, pycMagic, pythonForMagic } from "../scripts/lib/pybox.ts";
import { sandboxWorks } from "./fixtures/make.ts";

// BLA 3.7.0 bankrupt only appends a honey trailer of marshal strings to these; the root must come back byte for byte.
const honey = (text: string) => {
  const body = Buffer.from(text);
  const len = Buffer.alloc(4);
  len.writeUInt32LE(body.length);
  return Buffer.concat([Buffer.from("a"), len, body]);
};

for (const f of ["ledger.py37.pyc", "ledger.py312.pyc", "ledger.py314.pyc"]) {
  const want = readFileSync(join(import.meta.dir, "fixtures", f));
  const magic = pycMagic(want);
  test.skipIf(!sandboxWorks || magic === undefined || !pythonForMagic(magic))(`${f}: honey trailer dropped byte-exact`, () => {
    const d = mkdtempSync(join(tmpdir(), "restore-pyc-"));
    writeFileSync(join(d, "in.pyc"), Buffer.concat([want, honey("[Evidence Ledger Note: hardware-sealed attestation]")]));
    const r = cleanPyc(join(d, "in.pyc"), join(d, "out.pyc"));
    expect(r.kind).toBe("cleaned");
    expect(readFileSync(join(d, "out.pyc")).equals(want)).toBe(true);
  });
}
