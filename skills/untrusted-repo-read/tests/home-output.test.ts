import { afterAll, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { removeMadeFolders } from "../../anti-bla/scripts/lib/path-guard.ts";
import { sandboxWorks } from "../../anti-bla/tests/fixtures/make.ts";

const tmp = realpathSync(mkdtempSync(join(tmpdir(), "home-output-")));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

test("cleanup stops when a link replaces a parent of the new output", () => {
  const parent = join(tmp, "parent");
  const out = join(parent, "empty");
  const home = join(tmp, "other", "empty");
  mkdirSync(home, { recursive: true });
  mkdirSync(parent);
  const made = mkdirSync(out, { recursive: true });
  renameSync(parent, join(tmp, "moved"));
  symlinkSync(join(tmp, "other"), parent);
  expect(realpathSync(out)).toBe(home);
  removeMadeFolders(out, made);
  expect(existsSync(home)).toBe(true);
});

function homeTree(present: boolean) {
  const root = mkdtempSync(join(tmp, "run-"));
  const target = join(root, "target");
  const users = join(root, "users");
  mkdirSync(users);
  const team = join(users, "team");
  const home = join(team, "me");
  for (const name of ["me", "team/me"]) {
    mkdirSync(join(target, name), { recursive: true });
    writeFileSync(join(target, name, ".bashrc"), "copy");
  }
  symlinkSync("users/team/me", join(root, "profile"));
  symlinkSync("users", join(root, "alias"));
  if (present) {
    mkdirSync(home, { recursive: true });
    writeFileSync(join(home, ".bashrc"), "original");
  }
  return { root, target, users, team, home };
}

for (const script of ["anti-bla/scripts/sanitize.ts", "untrusted-repo-read/scripts/isolate.ts"]) {
  test.each(["existing", "missing"])(`${script} refuses a folder that contains home (home: %s)`, (state) => {
    const present = state === "existing";
    const { root, target, users, team, home } = homeTree(present);
    const mount = join(root, "mount");
    const outs = [team, users, join(root, "alias")];
    if (existsSync(join(root, "USERS"))) outs.push(join(root, "USERS"));
    if (sandboxWorks) {
      mkdirSync(mount);
      outs.push(mount);
    }
    // A fresh process reads HOME at startup. Its cache would create a missing home before either command runs.
    for (const HOME of [home, join(root, "profile"), "team/me"]) {
      const env = { ...process.env, HOME, USERPROFILE: HOME, BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0" };
      for (const out of outs) {
        const wrap = out === mount ? ["bwrap", "--dev-bind", "/", "/", "--bind", users, mount, "--"] : [];
        const run = Bun.spawnSync([...wrap, process.execPath, join(import.meta.dir, "../..", script), target, out], { cwd: users, env, stderr: "pipe" });
        expect(run.exitCode, JSON.stringify({ HOME, out, present })).toBe(1);
        expect(run.stderr.toString()).toContain("refusing: output must not contain the home folder");
        expect(readdirSync(users)).toEqual(present ? ["team"] : []);
        if (present) {
          expect(readdirSync(team)).toEqual(["me"]);
          expect(readFileSync(join(home, ".bashrc"), "utf8")).toBe("original");
        }
      }
    }
  });
}
