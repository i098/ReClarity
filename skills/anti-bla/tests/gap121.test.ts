import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sanitize } from "../scripts/sanitize.ts";
import { scan } from "../scripts/scan.ts";

// real BLA 3.6.1 bla_bind_scope output on a one-line license.cjs
const fixture = join(import.meta.dir, "fixtures/gap121");
const tmp = mkdtempSync(join(tmpdir(), "antibla-gap121-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

test("scan reports the bind-scope check and contract", () => {
  const r = scan(fixture);
  const f = r.findings.find((x) => x.id === "bind_scope");
  expect(f?.count).toBe(2);
  expect(r.level).not.toBe("none");
});

test("sanitize names the gate and keeps it byte-equal", () => {
  const out = join(tmp, "clean");
  const r = sanitize(fixture, out);
  const details = r.actions.map((a) => a.detail ?? "").join("\n");
  expect(details).toContain("BLA_BIND_SCOPE_CHECK: public license gate");
  expect(details).toContain("bind-scope.json");
  expect(readFileSync(join(out, "license.cjs"))).toEqual(readFileSync(join(fixture, "license.cjs")));
});

test("a plain file that only quotes the marker is not a finding", () => {
  const p = join(tmp, "plain.js");
  writeFileSync(p, 'console.log("BLA_BIND_SCOPE_CHECK is a BLA name");\n');
  expect(scan(p).findings.find((x) => x.id === "bind_scope")).toBeUndefined();
});
