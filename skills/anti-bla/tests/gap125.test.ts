import { afterAll, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unnamedEnclaveIslands } from "../scripts/lib/gap125.ts";
import { sanitize } from "../scripts/sanitize.ts";
import { scan } from "../scripts/scan.ts";

const tmp = mkdtempSync(join(tmpdir(), "antibla-125-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const fixture = (name: string): Buffer => readFileSync(join(__dirname, "fixtures", "gap125", name));

// Real BLA 3.6.1 output: `nosh.bla.so` is a gcc .so with its section headers removed; `noslot.bla.exe` is the first 8 KiB of a PE with no free section slot and no zero slack.
test.each([
  ["nosh.bla.so", 0x42a0, 2624],
  ["noslot.bla.exe", 1033, 3008],
])("%s: the unnamed island is found by its payload and zeroed", (name, at, len) => {
  const bytes = fixture(name);
  expect(unnamedEnclaveIslands(bytes)).toEqual([[at, len]]);
  const dir = join(tmp, name);
  mkdirSync(dir);
  writeFileSync(join(dir, name), bytes);
  expect(scan(join(dir, name)).findings.map((f) => f.id)).toContain("enclave_code_island");
  const report = sanitize(dir, join(tmp, `${name}.out`));
  const out = readFileSync(join(tmp, `${name}.out`, name));
  expect(report.actions.some((a) => a.kind === "enclave-section-zeroed")).toBe(true);
  expect(out.subarray(at, at + len).every((v) => v === 0)).toBe(true);
  expect(unnamedEnclaveIslands(out)).toEqual([]);
});

test("the RTTI names without the function islands in front are not an island", () => {
  const names = fixture("nosh.bla.so").subarray(0x42a0 + 2048);
  expect(unnamedEnclaveIslands(Buffer.concat([Buffer.alloc(4096, 0x90), names]))).toEqual([]);
});
