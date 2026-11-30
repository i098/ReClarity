import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sanitize } from "../scripts/sanitize.ts";
import { scan } from "../scripts/scan.ts";

// plain.elf: ELF head + a default V1 wire "10110001". bla.elf: the same bytes after BLA 3.6.1
// hardenAndOverflowElectronFuses(bytes, new SeededPrng("m1")): real wire patched in place + 34 decoys appended.
const fx = (n: string) => readFileSync(join(__dirname, "fixtures", "gap130", n));
const tmp = mkdtempSync(join(tmpdir(), "antibla-130-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
// pad past 1 MiB so the scan reads it as a native executable
const put = (dir: string, b: Buffer) => {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "app"), Buffer.concat([b, Buffer.alloc(1 << 20)]));
  return dir;
};
const hardened = (dir: string) => scan(dir).findings.filter((f) => f.id === "fuse_hardened");
const WANT = "RunAsNode=disabled, EnableCookieEncryption=enabled, EnableNodeOptionsEnvironmentVariable=disabled, EnableNodeCliInspectArguments=disabled, EnableEmbeddedAsarIntegrityValidation=enabled, OnlyLoadAppFromAsar=enabled";

describe("gap 130: hardened real fuse wire", () => {
  test("a default wire is not reported", () => {
    expect(hardened(put(join(tmp, "plain"), fx("plain.elf")))).toEqual([]);
  });

  test("BLA's hardened wire is named before and after the clean; the copy keeps the real states", () => {
    const src = put(join(tmp, "bla"), fx("bla.elf"));
    expect(hardened(src).flatMap((f) => f.where).join()).toContain(WANT);
    const out = join(tmp, "out");
    sanitize(src, out);
    const after = scan(out);
    expect(after.findings.map((f) => f.id)).toEqual(["fuse_hardened"]);
    expect(after.findings[0]?.where.join()).toContain(WANT);
    expect(readFileSync(join(out, "app")).includes(Buffer.from("010011"))).toBe(true);
  });
});
