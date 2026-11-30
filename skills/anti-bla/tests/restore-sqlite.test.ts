import { Database } from "bun:sqlite";
import { afterAll, expect, test } from "bun:test";
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dropHoney } from "../scripts/lib/sqlite.ts";

const tmp = mkdtempSync(join(tmpdir(), "antibla-restore-sqlite-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const FX = join(import.meta.dir, "fixtures");

test("BLA 3.7.0 bankrupt SQLite restores byte for byte", () => {
  const p = join(tmp, "app.sqlite");
  copyFileSync(join(FX, "restore-sqlite/app.bla370.sqlite"), p);
  const h = dropHoney(p);
  expect(h.tables).toContain("system_diagnostic_log");
  const got = readFileSync(p);
  const want = readFileSync(join(FX, "app.sqlite"));
  // Offset 96 holds the version of the SQLite that last wrote the file. BLA overwrites it with its own
  // and keeps no copy, so a clean copy carries the runner's version: compare it apart.
  const version = new Database(":memory:").query<{ v: string }, []>("SELECT sqlite_version() AS v").get()?.v ?? "";
  const [major = 0, minor = 0, patch = 0] = version.split(".").map(Number);
  expect(got.readUInt32BE(96)).toBe(major * 1_000_000 + minor * 1000 + patch);
  want.writeUInt32BE(got.readUInt32BE(96), 96);
  expect(got.equals(want)).toBe(true);
});
