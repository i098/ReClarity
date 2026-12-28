import { afterEach, describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  bumpTools,
  installTools,
  isSafeArchiveEntry,
  isSafeRelativePath,
  sha256Hex,
  validateManifest,
  type ToolsManifest,
} from "./ci-tools.ts";

const tempDirs: string[] = [];
const servers: Array<ReturnType<typeof Bun.serve>> = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function makeTarGz(dir: string, name: string, files: Record<string, string>): Uint8Array<ArrayBuffer> {
  const srcDir = makeTempDir("ci-tools-tar-src-");
  for (const [rel, content] of Object.entries(files)) {
    const target = join(srcDir, rel);
    mkdirSync(join(target, ".."), { recursive: true });
    writeFileSync(target, content);
  }
  const out = join(dir, name);
  const topEntries = Object.keys(files).map((entry) => entry.split("/")[0]!);
  execFileSync("tar", ["-czf", out, "-C", srcDir, ...new Set(topEntries)]);
  return Uint8Array.from(readFileSync(out));
}

function startServer(routes: Record<string, () => Response>): string {
  const server = Bun.serve({
    port: 0,
    fetch(req) {
      const path = new URL(req.url).pathname;
      const handler = routes[path];
      return handler ? handler() : new Response("not found", { status: 404 });
    },
  });
  servers.push(server);
  return `http://127.0.0.1:${server.port}`;
}

function nextSeeded(state: { value: number }): number {
  state.value = (state.value * 1664525 + 1013904223) >>> 0;
  return state.value;
}

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()!.stop(true);
  }
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("ci-tools manifest and path validation", () => {
  test("accepts repository manifest", () => {
    const manifest = validateManifest(JSON.parse(readFileSync(".github/ci-tools.json", "utf8")));
    expect(Object.keys(manifest).sort()).toEqual(["ratchet", "sentrux"]);
    expect(manifest.ratchet!.version).toBe("v0.7.0");
    expect(manifest.sentrux!.version).toBe("v0.5.7");
  });

  test("rejects unsafe relative paths and archive entries across all invalid forms", () => {
    const unsafePaths = [
      "",
      "/abs/path",
      "../escape",
      "a/../b",
      "a/..",
      "./dot",
      "a/./b",
      "a//b",
      "dir\\file",
      "bad\0name",
    ];
    for (const candidate of unsafePaths) {
      expect(isSafeRelativePath(candidate)).toBe(false);
    }
    expect(isSafeRelativePath("safe/path/bin")).toBe(true);
    expect(isSafeArchiveEntry("../evil")).toBe(false);
    expect(isSafeArchiveEntry("/etc/passwd")).toBe(false);
    expect(isSafeArchiveEntry("a\\b")).toBe(false);
    expect(isSafeArchiveEntry("a/../../b")).toBe(false);
    expect(isSafeArchiveEntry("./grammars/js.so")).toBe(true);
    expect(isSafeArchiveEntry("dir/file")).toBe(true);
  });

  test("rejects manifest entries with invalid sha256 or unsafe path fields", () => {
    const base: ToolsManifest = {
      tool: {
        repo: "acme/tool",
        version: "v1.0.0",
        assets: [{ name: "tool-v1.0.0.tar.gz", sha256: "a".repeat(64), archiveMember: "tool/tool", bin: "tool" }],
      },
    };
    const cases: unknown[] = [
      { ...base, tool: { ...base.tool!, repo: "invalid" } },
      { ...base, tool: { ...base.tool!, version: "1.0.0" } },
      { ...base, tool: { ...base.tool!, assets: [{ name: "a", sha256: "short", bin: "tool" }] } },
      { ...base, tool: { ...base.tool!, assets: [{ name: "a", sha256: "A".repeat(64), bin: "tool" }] } },
      { ...base, tool: { ...base.tool!, assets: [{ name: "sub/a", sha256: "a".repeat(64), bin: "tool" }] } },
      { ...base, tool: { ...base.tool!, assets: [{ name: "a", sha256: "a".repeat(64), bin: "sub/tool" }] } },
      { ...base, tool: { ...base.tool!, assets: [{ name: "a", sha256: "a".repeat(64), archiveMember: "../tool", bin: "tool" }] } },
      { ...base, tool: { ...base.tool!, assets: [{ name: "a", sha256: "a".repeat(64), extractHomeSubdir: "../plugins" }] } },
      { ...base, tool: { ...base.tool!, assets: [{ name: "a", sha256: "a".repeat(64) }] } },
      { ...base, tool: { ...base.tool!, assets: [{ name: "a", sha256: "a".repeat(64), bin: "tool", extractHomeSubdir: ".tool" }] } },
      { ...base, tool: { ...base.tool!, homeFiles: ["../escape"] } },
      { "../bad": base.tool! },
    ];
    for (const invalid of cases) {
      expect(() => validateManifest(invalid)).toThrow();
    }
  });
});

describe("ci-tools install", () => {
  test("installs verified archive binary, raw binary, extracted plugins, homeFiles, and GITHUB_PATH", async () => {
    const work = makeTempDir("ci-tools-install-");
    const dest = join(work, "dest");
    const home = join(work, "home");
    const githubPathFile = join(work, "github_path");
    const largeBinary = `#!/bin/sh\necho ok\n#${"x".repeat(2 * 1024 * 1024)}\n`;
    const toolTar = makeTarGz(work, "alpha-v1.0.0.tar.gz", {
      "alpha-v1.0.0/alpha": largeBinary,
    });
    const rawBin = new TextEncoder().encode("#!/bin/sh\necho beta\n");
    const pluginsTar = makeTarGz(work, "plugins.tar.gz", { "js.plugin": "plugin-bytes" });
    const manifest: ToolsManifest = {
      alpha: {
        repo: "acme/alpha",
        version: "v1.0.0",
        assets: [
          {
            name: "alpha-v1.0.0.tar.gz",
            sha256: sha256Hex(toolTar),
            archiveMember: "alpha-v1.0.0/alpha",
            bin: "alpha",
          },
        ],
      },
      beta: {
        repo: "acme/beta",
        version: "v2.0.0",
        assets: [
          { name: "beta-linux", sha256: sha256Hex(rawBin), bin: "beta" },
          { name: "plugins.tar.gz", sha256: sha256Hex(pluginsTar), extractHomeSubdir: ".beta/plugins" },
        ],
        homeFiles: [".beta/opt_out"],
      },
    };
    const manifestPath = join(work, "ci-tools.json");
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    const baseUrl = startServer({
      "/acme/alpha/releases/download/v1.0.0/alpha-v1.0.0.tar.gz": () => new Response(toolTar),
      "/acme/beta/releases/download/v2.0.0/beta-linux": () => new Response(rawBin),
      "/acme/beta/releases/download/v2.0.0/plugins.tar.gz": () => new Response(pluginsTar),
    });

    await installTools({ manifestPath, dest, home, downloadBase: baseUrl, githubPathFile });

    expect(readFileSync(join(dest, "bin", "alpha"), "utf8")).toBe(largeBinary);
    expect(statSync(join(dest, "bin", "alpha")).mode & 0o111).not.toBe(0);
    expect(readFileSync(join(dest, "bin", "beta"), "utf8")).toBe("#!/bin/sh\necho beta\n");
    expect(statSync(join(dest, "bin", "beta")).mode & 0o111).not.toBe(0);
    expect(readFileSync(join(home, ".beta/plugins/js.plugin"), "utf8")).toBe("plugin-bytes");
    expect(existsSync(join(home, ".beta/opt_out"))).toBe(true);
    expect(readFileSync(githubPathFile, "utf8")).toBe(`${join(dest, "bin")}\n`);
  });

  test("rejects sha256 mismatch across 64 seeded tampered payloads without writing outputs", async () => {
    const work = makeTempDir("ci-tools-tamper-");
    const dest = join(work, "dest");
    const home = join(work, "home");
    const githubPathFile = join(work, "github_path");
    const seed = { value: 42 };
    for (let i = 0; i < 64; i += 1) {
      const length = 1 + (nextSeeded(seed) % 256);
      const original = new Uint8Array(length);
      for (let j = 0; j < length; j += 1) {
        original[j] = nextSeeded(seed) & 0xff;
      }
      const tampered = original.slice();
      const flipIndex = nextSeeded(seed) % length;
      const flipMask = 1 << (nextSeeded(seed) % 8);
      tampered[flipIndex] = tampered[flipIndex]! ^ flipMask;
      const manifest: ToolsManifest = {
        beta: {
          repo: "acme/beta",
          version: "v1.0.0",
          assets: [{ name: "beta-bin", sha256: sha256Hex(original), bin: "beta" }],
          homeFiles: [".beta/opt_out"],
        },
      };
      const manifestPath = join(work, `m-${i}.json`);
      writeFileSync(manifestPath, JSON.stringify(manifest));
      const baseUrl = startServer({
        "/acme/beta/releases/download/v1.0.0/beta-bin": () => new Response(tampered),
      });
      await expect(
        installTools({ manifestPath, dest, home, downloadBase: baseUrl, githubPathFile }),
      ).rejects.toThrow("sha256 mismatch");
      expect(existsSync(join(dest, "bin", "beta"))).toBe(false);
      expect(existsSync(join(home, ".beta/opt_out"))).toBe(false);
      expect(existsSync(githubPathFile)).toBe(false);
    }
  });

  test("rejects tar archive containing parent traversal entry before extracting", async () => {
    const work = makeTempDir("ci-tools-tar-escape-");
    const dest = join(work, "dest");
    const home = join(work, "home");
    const evilTarPath = join(work, "evil.tar.gz");
    const payloadDir = join(work, "payload");
    mkdirSync(payloadDir, { recursive: true });
    writeFileSync(join(payloadDir, "escaped.txt"), "bad");
    execFileSync("tar", ["-czf", evilTarPath, "-P", "-C", payloadDir, "../payload/escaped.txt"]);
    const evilBytes = new Uint8Array(readFileSync(evilTarPath));
    const manifest: ToolsManifest = {
      beta: {
        repo: "acme/beta",
        version: "v1.0.0",
        assets: [{ name: "evil.tar.gz", sha256: sha256Hex(evilBytes), extractHomeSubdir: ".beta/plugins" }],
      },
    };
    const manifestPath = join(work, "ci-tools.json");
    writeFileSync(manifestPath, JSON.stringify(manifest));
    const baseUrl = startServer({
      "/acme/beta/releases/download/v1.0.0/evil.tar.gz": () => new Response(evilBytes),
    });

    await expect(installTools({ manifestPath, dest, home, downloadBase: baseUrl })).rejects.toThrow("unsafe archive entry");
    expect(existsSync(join(home, ".beta/plugins"))).toBe(false);
  });
});

describe("ci-tools bump", () => {
  test("updates version, asset names, archiveMember, and sha256 via digest and download fallback", async () => {
    const work = makeTempDir("ci-tools-bump-");
    const alphaBytes = new TextEncoder().encode("alpha-v2");
    const betaBytes = new TextEncoder().encode("beta-v2");
    const initial: ToolsManifest = {
      alpha: {
        repo: "acme/alpha",
        version: "v1.0.0",
        assets: [
          {
            name: "alpha-v1.0.0.tar.gz",
            sha256: "0".repeat(64),
            archiveMember: "alpha-v1.0.0/alpha",
            bin: "alpha",
          },
        ],
      },
      beta: {
        repo: "acme/beta",
        version: "v1.0.0",
        assets: [{ name: "beta-linux", sha256: "1".repeat(64), bin: "beta" }],
      },
    };
    const manifestPath = join(work, "ci-tools.json");
    writeFileSync(manifestPath, JSON.stringify(initial, null, 2));
    const baseUrl = startServer({
      "/repos/acme/alpha/releases/latest": () =>
        Response.json({
          tag_name: "v1.2.0",
          assets: [
            {
              name: "alpha-v1.2.0.tar.gz",
              digest: `sha256:${sha256Hex(alphaBytes)}`,
            },
          ],
        }),
      "/repos/acme/beta/releases/latest": () =>
        Response.json({
          tag_name: "v2.0.0",
          assets: [
            {
              name: "beta-linux",
              digest: null,
              browser_download_url: `${baseUrl}/downloads/beta-linux`,
            },
          ],
        }),
      "/downloads/beta-linux": () => new Response(betaBytes),
    });

    const checkResult = await bumpTools({ manifestPath, apiBase: baseUrl, downloadBase: baseUrl, check: true });
    expect(checkResult.changed).toEqual(["alpha", "beta"]);
    expect(JSON.parse(readFileSync(manifestPath, "utf8"))).toEqual(initial);

    const writeResult = await bumpTools({ manifestPath, apiBase: baseUrl, downloadBase: baseUrl });
    expect(writeResult.changed).toEqual(["alpha", "beta"]);
    const updated = JSON.parse(readFileSync(manifestPath, "utf8")) as ToolsManifest;
    expect(updated.alpha).toEqual({
      repo: "acme/alpha",
      version: "v1.2.0",
      assets: [
        {
          name: "alpha-v1.2.0.tar.gz",
          sha256: sha256Hex(alphaBytes),
          archiveMember: "alpha-v1.2.0/alpha",
          bin: "alpha",
        },
      ],
    });
    expect(updated.beta!.assets[0]!.sha256).toBe(sha256Hex(betaBytes));

    const secondCheck = await bumpTools({ manifestPath, apiBase: baseUrl, downloadBase: baseUrl, check: true });
    expect(secondCheck.changed).toEqual([]);
  });

  test("leaves manifest untouched when any asset is missing or download origin differs", async () => {
    const work = makeTempDir("ci-tools-bump-fail-");
    const initial: ToolsManifest = {
      alpha: {
        repo: "acme/alpha",
        version: "v1.0.0",
        assets: [{ name: "alpha-v1.0.0.tar.gz", sha256: "0".repeat(64), bin: "alpha" }],
      },
      beta: {
        repo: "acme/beta",
        version: "v1.0.0",
        assets: [
          { name: "beta-linux", sha256: "1".repeat(64), bin: "beta" },
          { name: "grammars.tar.gz", sha256: "2".repeat(64), extractHomeSubdir: ".beta/plugins" },
        ],
      },
    };
    const manifestPath = join(work, "ci-tools.json");
    const rawInitial = JSON.stringify(initial, null, 2);
    writeFileSync(manifestPath, rawInitial);
    const baseUrl = startServer({
      "/repos/acme/alpha/releases/latest": () =>
        Response.json({
          tag_name: "v1.1.0",
          assets: [{ name: "alpha-v1.1.0.tar.gz", digest: `sha256:${"a".repeat(64)}` }],
        }),
      "/repos/acme/beta/releases/latest": () =>
        Response.json({
          tag_name: "v1.2.0",
          assets: [{ name: "beta-linux", digest: `sha256:${"b".repeat(64)}` }],
        }),
      "/repos/acme/alpha/releases/tags/v1.3.0": () =>
        Response.json({
          tag_name: "v1.3.0",
          assets: [{ name: "alpha-v1.3.0.tar.gz", browser_download_url: "https://evil.example/a" }],
        }),
    });

    await expect(bumpTools({ manifestPath, apiBase: baseUrl, downloadBase: baseUrl })).rejects.toThrow(
      "missing asset grammars.tar.gz",
    );
    expect(readFileSync(manifestPath, "utf8")).toBe(rawInitial);

    await expect(
      bumpTools({ manifestPath, tool: "alpha", version: "v1.3.0", apiBase: baseUrl, downloadBase: baseUrl }),
    ).rejects.toThrow("unexpected origin");
    expect(readFileSync(manifestPath, "utf8")).toBe(rawInitial);

    await expect(bumpTools({ manifestPath, version: "v1.3.0" })).rejects.toThrow("--version requires --tool");
  });
});
