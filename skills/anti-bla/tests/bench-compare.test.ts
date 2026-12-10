import { join } from "node:path";
import { expect, test } from "bun:test";
import { FormatCell, latestComparable, regressions, sameFormatBytes, type Result } from "../../../docs/benchmark/compare.ts";

const cell = (behaviour: string) => [{ arm: "plain", behaviour: "equal" }, { arm: "reclarity", behaviour }];
const run = (version: string, js: string, release: string, rea?: string): Result => ({
  date: "2026-11-29",
  versions: { [version]: { js: { s1: cell(js) }, release: { asar: cell(release) }, ...(rea ? { rea: { status: rea } } : {}) } },
});

test("a lost correct answer or a worse measured REA status is a regression; a newer BLA with the same results is not", () => {
  const recorded = run("3.5.9", "equal", "equal", "ok");
  expect(regressions(recorded, run("3.6.1", "equal", "equal", "ok"))).toEqual([]);
  expect(regressions(recorded, run("3.6.1", "crash", "equal", "ok"))).toEqual(["lost a correct answer: js:s1"]);
  expect(regressions(recorded, run("3.6.1", "equal", "diff", "limit"))).toEqual(["lost a correct answer: release:asar", "REA status on the clean copy: ok -> limit"]);
  expect(regressions(run("3.5.9", "crash", "equal", "limit"), run("3.6.1", "equal", "equal", "ok"))).toEqual([]);
});

test("a new run without a REA status does not fail on REA", () => {
  expect(regressions(run("3.5.9", "equal", "equal", "ok"), run("3.6.1", "equal", "equal"))).toEqual([]);
});

test("the recorded results hold a comparable run, and bla-3.7.0.json (no per-seed cells) is skipped", () => {
  const recorded = latestComparable(join(import.meta.dir, "../../../docs/benchmark/results"))!;
  expect(recorded.versions).toBeDefined();
  expect(regressions(recorded, recorded)).toEqual([]);
});

const fmtCell = (result: "restored" | "changed" | "unchanged" | "tool-failed"): FormatCell[] => [{ arm: "plain", result: "unchanged", ms: 0 }, { arm: "reclarity", result, ms: 1 }];
const fmtRun = (formats: Record<string, "restored" | "changed" | "unchanged" | "tool-failed">): Result => {
  const f: Record<string, FormatCell[]> = {};
  for (const [k, v] of Object.entries(formats)) f[k] = fmtCell(v);
  return { date: "2026-11-29", versions: { "3.10.0": { js: { s1: cell("equal") }, release: { asar: cell("equal") } } }, formats: f };
};

test("a format restored in the recorded run that is not restored now is a regression", () => {
  const recorded = fmtRun({ "app.bla.sqlite": "restored", "ledger.py37.bla.pyc": "changed" });
  const now = fmtRun({ "app.bla.sqlite": "changed", "ledger.py37.bla.pyc": "unchanged" });
  expect(regressions(recorded, now)).toEqual(["lost a restored format: app.bla.sqlite (restored -> changed)"]);
  expect(regressions(recorded, fmtRun({ "app.bla.sqlite": "restored", "ledger.py37.bla.pyc": "unchanged" }))).toEqual([]);
  // a format that stays failed is not a regression, whatever the failure kind
  expect(regressions(fmtRun({ "app.bla.sqlite": "changed" }), fmtRun({ "app.bla.sqlite": "unchanged" }))).toEqual([]);
  // a format gone entirely from the new run is a loss
  expect(regressions(recorded, fmtRun({ "ledger.py37.bla.pyc": "changed" }))).toEqual(["lost a restored format: app.bla.sqlite (restored -> missing)"]);
  // runs without formats are not comparable
  expect(regressions(recorded, run("3.10.0", "equal", "equal"))).toEqual([]);
});

test("sameFormatBytes ignores the SQLite library-version field", () => {
  const want = Buffer.alloc(200);
  const got = Buffer.from(want);
  got.writeUInt32BE(3_054_001, 96);
  expect(sameFormatBytes(got, want, true)).toBe(true);
  got[50] = 1;
  expect(sameFormatBytes(got, want, true)).toBe(false);
  expect(sameFormatBytes(got, want, false)).toBe(false);
  expect(sameFormatBytes(Buffer.alloc(50), want, true)).toBe(false);
  expect(sameFormatBytes(Buffer.alloc(300), want, true)).toBe(false);
});
