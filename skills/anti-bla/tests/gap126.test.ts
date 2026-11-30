import { afterAll, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { foldPath } from "../scripts/fold-js.ts";

// fixtures/gap126: BLA 3.6.1 `bla harden . --seed m1 --intensity balanced` of a 2-file CJS project.
const src = join(import.meta.dir, "fixtures", "gap126");
const tmp = mkdtempSync(join(tmpdir(), "antibla-gap126-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const decoy = /"calibrated"|16777619|status: "idle"/g;
const hits = (dir: string): number =>
  ["app.js", "lib.js"].reduce((n, f) => n + (readFileSync(join(dir, f), "utf8").match(decoy)?.length ?? 0), 0);
const run = (dir: string): string => execFileSync("node", [join(dir, "app.js")], { encoding: "utf8" });

test("the hypothesis-revision decoy chain and its attention sinks leave the clean copy, and it runs equal", () => {
  const out = join(tmp, "copy");
  foldPath(src, out);
  expect(hits(src)).toBeGreaterThan(0);
  expect(hits(out)).toBe(0);
  expect(run(out)).toBe(run(src));
});
