import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decideByScan } from "../scripts/decide.ts";
import { run } from "../scripts/run.ts";
import { scan } from "../scripts/scan.ts";
import { readFixture, reaPrinting } from "./fixtures/make.ts";
const sandboxWorks = !!Bun.which("bwrap") && Bun.spawnSync(["bwrap", "--ro-bind", "/", "/", "true"]).exitCode === 0;
const tmp = mkdtempSync(join(tmpdir(), "antibla-run-gate-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const LIMITED = reaPrinting("limited.json");

/** A folder with `files` and a package.json that names the entry. */
function app(name: string, files: Record<string, string>, main: string): string {
  const dir = join(tmp, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name, main }));
  for (const [file, text] of Object.entries(files)) writeFileSync(join(dir, file), text);
  return dir;
}

describe.skipIf(!sandboxWorks)("run scan gate", () => {
  test("score ≥ SCAN_GATE: REA on the original is skipped, one run on the clean copy only", () => {
    const dir = app("gate-hardened", { "main.js": readFixture("main.bla.js").toString() }, "main.js");
    expect(scan(dir).score).toBeGreaterThanOrEqual(90);
    const work = join(tmp, "w-gate-hardened");
    const seen = join(tmp, "w-gate-hardened-seen");
    const r = run(dir, { work, rea: `echo {target} >> ${seen}; ${LIMITED}` });
    expect(r.verdict).toBe("hardened");
    // the original never ran: only the clean copy is in the attempt list and the fake REA log
    expect(r.attempts.map((a) => a.copy)).toEqual([join(work, "a-clean")]);
    expect(readFileSync(seen, "utf8").trim().split("\n")).toEqual([join(work, "a-clean")]);
    expect(r.prepared).toBe(join(work, "a-clean"));
    expect(r.decision?.proof?.runs).toBe("equal");
    expect(r.notes.join("\n")).toContain("REA on the original was skipped");
  });

  test("score 0: the two-key path is kept", () => {
    const dir = app("gate-plain", { "main.js": readFixture("main.js").toString() }, "main.js");
    expect(scan(dir).score).toBe(0);
    const work = join(tmp, "w-gate-plain");
    const seen = join(tmp, "w-gate-plain-seen");
    const r = run(dir, { work, rea: `echo {target} >> ${seen}; ${LIMITED}` });
    expect(r.verdict).toBe("limited-real");
    expect(r.attempts.map((a) => a.copy)).toEqual([dir]);
    expect(readFileSync(seen, "utf8").trim().split("\n")).toEqual([dir]);
    expect(existsSync(join(work, "a-clean"))).toBe(false);
  });

  test("decideByScan refuses a plain build: the clean copy lost nothing", () => {
    const dir = app("gate-proof-refuses", { "main.js": readFixture("main.js").toString() }, "main.js");
    expect(decideByScan(dir, { work: join(tmp, "w-gate-proof-refuses") })).toBeUndefined();
  });
});
