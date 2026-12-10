import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isNew, newestRecorded } from "../../../docs/benchmark/check-new.ts";

test("newestRecorded reads the top-level bla and the versions keys", () => {
  const d = mkdtempSync(join(tmpdir(), "blanew-"));
  writeFileSync(join(d, "a.json"), JSON.stringify({ bla: "3.7.0" }));
  writeFileSync(join(d, "b.json"), JSON.stringify({ versions: { "3.8.0": {}, "3.6.1": {} } }));
  expect(newestRecorded(d)).toBe("3.8.0");
  rmSync(d, { recursive: true, force: true });
});

test("newestRecorded of a directory without results is undefined", () => {
  const d = mkdtempSync(join(tmpdir(), "blanew-"));
  expect(newestRecorded(d)).toBeUndefined();
  rmSync(d, { recursive: true, force: true });
});

test("isNew flags only strictly newer releases", () => {
  expect(isNew("3.8.0", "3.9.0")).toBe(true);
  expect(isNew(undefined, "3.9.0")).toBe(true);
  expect(isNew("3.8.0", "3.8.0")).toBe(false);
  expect(isNew("3.8.0", "3.8.3")).toBe(true);
  expect(isNew("3.9.0", "3.8.3")).toBe(false);
});
test("CLI output places the latest version on its own line", async () => {
  const repo = join(import.meta.dir, "../../..");
  const proc = Bun.spawn([process.execPath, join(repo, "docs/benchmark/check-new.ts"), "--latest", "3.10.0"], { cwd: repo, stdout: "pipe" });
  const out = await new Response(proc.stdout).text();
  expect(out.split("\n").find((l) => l.startsWith("latest: "))).toBe("latest: 3.10.0");
});
