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
  expect(readFileSync(p).equals(readFileSync(join(FX, "app.sqlite")))).toBe(true);
});
