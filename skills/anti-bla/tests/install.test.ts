import { afterAll, describe, expect, test } from "bun:test";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { MCP_AGENTS, mcpAgent } from "../scripts/lib/mcp-clients.ts";
import { bunOnly } from "./fixtures/make.ts";

const SKILL = join(import.meta.dir, "..");
const INSTALL = join(SKILL, "scripts", "install.ts");
const PROXY = join(SKILL, "scripts", "mcp-proxy.ts");
const tmp = mkdtempSync(join(tmpdir(), "antibla-install-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

/** A throwaway HOME and PATH: an empty folder in front, the fake REA behind it, and a folder with only bun. Nothing of the host is touched. */
function machine(name: string, extraEnv: Record<string, string> = {}) {
  const root = join(tmp, name);
  const [home, front, reaDir] = ["home", "front", "rea-bin"].map((d) => join(root, d)) as [string, string, string];
  for (const d of [home, front, reaDir]) mkdirSync(d, { recursive: true });
  const fake = join(reaDir, "rea");
  copyFileSync(join(import.meta.dir, "fixtures", "fake-rea.ts"), fake);
  chmodSync(fake, 0o755);
  const claude = join(home, ".claude.json");
  writeFileSync(claude, JSON.stringify({ mcpServers: { rea: { command: "node", args: ["/abs/rea.mjs", "mcp"] } } }));
  const env = { HOME: home, PATH: `${front}:${reaDir}:${bunOnly(join(root, "bun-bin"))}:/usr/bin:/bin`, FAKE_LOG: join(root, "calls"), ...extraEnv };
  const install = (...args: string[]) => {
    const p = Bun.spawnSync(["bun", INSTALL, ...args], { env, stdout: "pipe", stderr: "pipe" });
    return { code: p.exitCode, out: p.stdout.toString() + p.stderr.toString() };
  };
  const launcher = (): { command: string; args: string[] } => JSON.parse(readFileSync(claude, "utf8")).mcpServers.rea;
  return { home, front, env, install, launcher, state: join(home, ".config", "reclarity", "install.json"), claude };
}

describe("install.ts", () => {
  test("every setup client name maps to its own `rea mcp add --agent` id, and a client is wrapped for any agent", () => {
    expect(Object.keys(MCP_AGENTS)).toHaveLength(26);
    expect(new Set(Object.values(MCP_AGENTS)).size).toBe(26);
    for (const id of Object.values(MCP_AGENTS)) expect(id).toMatch(/^[a-z][a-z0-9-]*$/);
    expect(mcpAgent("claude_code")).toBe("claude-code");
    expect(mcpAgent("cline_vscode")).toBe("cline");
    expect(mcpAgent("not_in_rea")).toBe("not-in-rea");

    const m = machine("cline", { FAKE_CLIENT: "cline_vscode" });
    const r = m.install();
    expect(r.code).toBe(0);
    expect(r.out).toContain("mcp: cline_vscode wrapped");
    expect(m.launcher().args).toContain(PROXY);
  });

  test("install finds the REA entry, wraps it, and puts the shim in the first folder on PATH; --check reports it", () => {
    const m = machine("full");
    expect(m.install("--check").code).toBe(1);

    const r = m.install();
    expect(r.out).toContain(`shim: ${join(m.front, "rea")} (first on PATH)`);
    expect(r.out).toContain("mcp: claude_code wrapped");
    expect(r.code).toBe(0);
    expect(existsSync(join(m.front, "rea"))).toBe(true);
    expect(JSON.parse(readFileSync(m.state, "utf8"))).toMatchObject({ skill: SKILL, shim: join(m.front, "rea") });
    expect(m.launcher()).toEqual({ command: process.execPath, args: [PROXY, "--", "node", "/abs/rea.mjs", "mcp"] });
    expect(existsSync(join(m.home, ".bashrc"))).toBe(false);

    const c = m.install("--check");
    expect(c.code).toBe(0);
    expect(c.out).toContain("shim:");
    expect(c.out).toContain("mcp: claude_code wrapped");
  });

  test("install twice wraps once", () => {
    const m = machine("twice");
    m.install();
    expect(m.install().code).toBe(0);
    expect(m.launcher().args.filter((a) => a === PROXY)).toHaveLength(1);
  });

  test("--remove puts the launcher back, takes the shim away, and --check then reports the missing shim", () => {
    const m = machine("remove");
    const before = readFileSync(m.claude, "utf8");
    m.install();
    const r = m.install("--remove");
    expect(r.code).toBe(0);
    expect(r.out).toContain("mcp: claude_code restored");
    expect(r.out).toContain(`shim: ${join(m.front, "rea")} removed`);
    expect(existsSync(join(m.front, "rea"))).toBe(false);
    expect(existsSync(m.state)).toBe(false);
    expect(m.launcher()).toEqual(JSON.parse(before).mcpServers.rea);
    expect(m.install("--check").out).toContain("shim: not installed");
    expect(m.install("--remove").code).toBe(0);
  });

  test("--remove refuses to rewrite a proxied registration missing --", () => {
    const m = machine("remove-no-sep");
    const wrapped = { command: process.execPath, args: [PROXY, "node", "/abs/rea.mjs", "mcp"] };
    const before = JSON.stringify({ mcpServers: { rea: wrapped } });
    writeFileSync(m.claude, before);
    const r = m.install("--remove");
    expect(r.code).toBe(1);
    expect(r.out).toContain("mcp: claude_code NOT restored");
    expect(r.out).not.toContain("mcp: claude_code restored");
    expect(m.launcher()).toEqual(wrapped);
    expect(readFileSync(m.claude, "utf8")).toBe(before);
  });

  test("a `rea` that is not a ReClarity shim in the shim folder is left alone", () => {
    const m = machine("foreign");
    writeFileSync(join(m.front, "rea"), "#!/bin/sh\necho mine\n");
    const r = m.install();
    expect(r.code).toBe(1);
    expect(r.out).toContain("is not a ReClarity shim, so it was left alone");
    expect(readFileSync(join(m.front, "rea"), "utf8")).toBe("#!/bin/sh\necho mine\n");
    expect(m.launcher().command).toBe("node");
  });

  test("no REA on PATH: exit 1 with a message", () => {
    const m = machine("no-rea");
    rmSync(join(dirname(m.front), "rea-bin", "rea"));
    const r = m.install();
    expect(r.code).toBe(1);
    expect(r.out).toContain("No REA on PATH");
  });

  test("a shim folder that is not first on PATH gets one marked PATH line in the profiles that exist; install again changes nothing; --remove deletes only that line", () => {
    const m = machine("profile");
    const bin = join(m.home, ".local", "bin");
    writeFileSync(join(m.home, ".zshrc"), "alias a=b");
    const r = m.install("--bin", bin);
    expect(r.code).toBe(0);
    expect(r.out).toContain(`profile: PATH line added to ${join(m.home, ".zshrc")}`);
    expect(existsSync(join(m.home, ".bashrc"))).toBe(false);
    const line = 'export PATH="$HOME/.local/bin:$PATH" # reclarity-shim';
    expect(readFileSync(join(m.home, ".zshrc"), "utf8")).toBe(`alias a=b\n${line}\n`);
    expect(m.install("--check").code).toBe(0);
    expect(m.install("--bin", bin).out).toContain("PATH line already in");
    expect(readFileSync(join(m.home, ".zshrc"), "utf8")).toBe(`alias a=b\n${line}\n`);

    const r2 = m.install("--remove");
    expect(r2.code).toBe(0);
    expect(r2.out).toContain(`profile: PATH line removed from ${join(m.home, ".zshrc")}`);
    expect(readFileSync(join(m.home, ".zshrc"), "utf8")).toBe("alias a=b\n");
  });

  test("a HOME with no profile gets .bashrc and .profile, and a new login shell finds the shim first", () => {
    const m = machine("fresh-home");
    expect(m.install("--bin", join(m.home, ".local", "bin")).code).toBe(0);
    for (const f of [".bashrc", ".profile"]) expect(readFileSync(join(m.home, f), "utf8")).toContain("# reclarity-shim");
    const p = Bun.spawnSync(["bash", "-lc", "command -v rea"], { env: m.env, stdout: "pipe" });
    expect(p.stdout.toString().trim()).toBe(join(m.home, ".local", "bin", "rea"));
    m.install("--remove");
    expect(readFileSync(join(m.home, ".profile"), "utf8")).toBe("");
  });
});
