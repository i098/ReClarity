// Intent: the Nix-host CI job sets ANTI_BLA_REQUIRE_SANDBOX=1 so a host where bwrap cannot start fails the run instead of
// skipping every sandbox test (proposal 2 of the weekly architecture review: a missing Nix mount must fail before merge).
import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MAKE = join(import.meta.dir, "fixtures", "make.ts");

const loadWithoutBwrap = (require: string | undefined) => {
  const empty = mkdtempSync(join(tmpdir(), "antibla-nobwrap-"));
  try {
    const env: Record<string, string> = { PATH: empty, HOME: tmpdir() };
    if (require !== undefined) env.ANTI_BLA_REQUIRE_SANDBOX = require;
    return Bun.spawnSync([process.execPath, "-e", `const m = await import(${JSON.stringify(MAKE)}); console.log(m.sandboxWorks);`], { env, stdout: "pipe", stderr: "pipe" });
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
};

test("without bwrap and ANTI_BLA_REQUIRE_SANDBOX=1, loading the sandbox fixtures fails and names the variable", () => {
  const r = loadWithoutBwrap("1");
  expect(r.exitCode).not.toBe(0);
  expect(r.stderr.toString()).toContain("ANTI_BLA_REQUIRE_SANDBOX=1, but bwrap cannot start a sandbox on this host");
});

test("without bwrap and without the variable, the sandbox tests skip: sandboxWorks is false", () => {
  const r = loadWithoutBwrap(undefined);
  expect(r.exitCode).toBe(0);
  expect(r.stdout.toString().trim()).toBe("false");
});
