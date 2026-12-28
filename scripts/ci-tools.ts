import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  appendFileSync,
  chmodSync,
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

export type ToolAsset = {
  name: string;
  sha256: string;
  archiveMember?: string;
  bin?: string;
  extractHomeSubdir?: string;
};

export type ToolSpec = {
  repo: string;
  version: string;
  assets: ToolAsset[];
  homeFiles?: string[];
};

export type ToolsManifest = Record<string, ToolSpec>;

type ReleaseAsset = {
  name: string;
  digest?: string | null;
  browser_download_url?: string;
};

type ReleasePayload = {
  tag_name: string;
  assets: ReleaseAsset[];
};

type InstallOptions = {
  manifestPath?: string;
  dest?: string;
  home?: string;
  downloadBase?: string;
  githubPathFile?: string;
};

type BumpOptions = {
  manifestPath?: string;
  tool?: string;
  version?: string;
  apiBase?: string;
  downloadBase?: string;
  check?: boolean;
};

type StagedFile = { source: string; target: string };
type StagedArchive = { archive: string; targetDir: string };

const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const VERSION_RE = /^v\d+\.\d+\.\d+(?:[.-][A-Za-z0-9]+)*$/;
const SHA256_RE = /^[0-9a-f]{64}$/;
const DEFAULT_MANIFEST = ".github/ci-tools.json";
const DEFAULT_API_BASE = "https://api.github.com";
const DEFAULT_DOWNLOAD_BASE = "https://github.com";

export function isSafeRelativePath(value: string): boolean {
  if (!value || value.startsWith("/") || value.includes("\0") || value.includes("\\")) {
    return false;
  }
  return value.split("/").every((part) => part.length > 0 && part !== "." && part !== "..");
}

export function isSafeArchiveEntry(value: string): boolean {
  if (!value || value.startsWith("/") || value.includes("\0") || value.includes("\\")) {
    return false;
  }
  const trimmed = value.replace(/^\.\//, "");
  return trimmed.split("/").every((part) => part !== "..");
}

function asRecord(raw: unknown, label: string): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`${label} must be an object`);
  }
  return raw as Record<string, unknown>;
}

function optionalString(obj: Record<string, unknown>, key: string): string | undefined {
  const value = obj[key];
  return typeof value === "string" ? value : undefined;
}

function assertSafePath(label: string, value: string, singleSegment = false): void {
  if (!isSafeRelativePath(value) || (singleSegment && value.includes("/"))) {
    throw new Error(`unsafe ${label}: ${value}`);
  }
}

function assertPattern(value: string, pattern: RegExp, message: string): void {
  if (!pattern.test(value)) {
    throw new Error(message);
  }
}

function validateHomeFiles(toolName: string, raw: unknown): string[] | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (!Array.isArray(raw)) {
    throw new Error(`${toolName}: homeFiles must be an array`);
  }
  return raw.map((entry) => {
    if (typeof entry !== "string") {
      throw new Error(`${toolName}: homeFiles entries must be strings`);
    }
    assertSafePath(`${toolName} homeFile`, entry);
    return entry;
  });
}

function validateAssetFields(toolName: string, name: string, asset: ToolAsset): void {
  const hasBin = Boolean(asset.bin);
  const hasSubdir = Boolean(asset.extractHomeSubdir);
  if (hasBin === hasSubdir) {
    throw new Error(`${toolName}: ${name} must set exactly one of bin or extractHomeSubdir`);
  }
  if (asset.archiveMember && !hasBin) {
    throw new Error(`${toolName}: ${name} sets archiveMember without bin`);
  }
}

function readOptionalSafePath(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  singleSegment = false,
): string | undefined {
  const value = optionalString(obj, key);
  if (value !== undefined) assertSafePath(label, value, singleSegment);
  return value;
}

function validateAsset(toolName: string, raw: unknown): ToolAsset {
  const obj = asRecord(raw, `${toolName}: asset`);
  const name = optionalString(obj, "name") ?? "";
  const sha256 = optionalString(obj, "sha256") ?? "";
  assertSafePath(`${toolName} asset name`, name, true);
  assertPattern(sha256, SHA256_RE, `${toolName}: invalid sha256 for ${name}`);
  const asset: ToolAsset = { name, sha256 };
  const archiveMember = readOptionalSafePath(obj, "archiveMember", `${toolName} archiveMember`);
  const bin = readOptionalSafePath(obj, "bin", `${toolName} bin`, true);
  const extractHomeSubdir = readOptionalSafePath(obj, "extractHomeSubdir", `${toolName} extractHomeSubdir`);
  if (archiveMember !== undefined) asset.archiveMember = archiveMember;
  if (bin !== undefined) asset.bin = bin;
  if (extractHomeSubdir !== undefined) asset.extractHomeSubdir = extractHomeSubdir;
  validateAssetFields(toolName, name, asset);
  return asset;
}

function validateTool(toolName: string, raw: unknown): ToolSpec {
  const obj = asRecord(raw, `${toolName}: tool entry`);
  const repo = optionalString(obj, "repo") ?? "";
  const version = optionalString(obj, "version") ?? "";
  assertPattern(repo, REPO_RE, `${toolName}: invalid repo ${repo}`);
  assertPattern(version, VERSION_RE, `${toolName}: invalid version ${version}`);
  if (!Array.isArray(obj.assets) || obj.assets.length === 0) {
    throw new Error(`${toolName}: assets must be a non-empty array`);
  }
  const assets = obj.assets.map((item) => validateAsset(toolName, item));
  const homeFiles = validateHomeFiles(toolName, obj.homeFiles);
  return homeFiles ? { repo, version, assets, homeFiles } : { repo, version, assets };
}

export function validateManifest(raw: unknown): ToolsManifest {
  const entries = Object.entries(asRecord(raw, "manifest"));
  if (entries.length === 0) {
    throw new Error("manifest must define at least one tool");
  }
  const manifest: ToolsManifest = {};
  for (const [name, value] of entries) {
    assertSafePath("tool name", name, true);
    manifest[name] = validateTool(name, value);
  }
  return manifest;
}

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function loadManifest(path: string): ToolsManifest {
  return validateManifest(JSON.parse(readFileSync(path, "utf8")));
}

function authHeaders(): Record<string, string> {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  return token
    ? { "User-Agent": "reclarity-ci-tools", Authorization: `Bearer ${token}` }
    : { "User-Agent": "reclarity-ci-tools" };
}

async function fetchBytes(url: string, label: string): Promise<Uint8Array> {
  const res = await fetch(url, { headers: authHeaders() });
  if (!res.ok) {
    throw new Error(`failed to fetch ${label}: HTTP ${res.status}`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

function assertArchiveEntriesSafe(archivePath: string): void {
  const lines = execFileSync("tar", ["-tzf", archivePath], { encoding: "utf8" })
    .split("\n")
    .filter((line) => line.length > 0);
  if (lines.length === 0) {
    throw new Error(`empty archive: ${archivePath}`);
  }
  for (const line of lines) {
    if (!isSafeArchiveEntry(line)) {
      throw new Error(`unsafe archive entry: ${line}`);
    }
  }
}

function extractArchiveMember(archivePath: string, member: string, targetPath: string): void {
  const fd = openSync(targetPath, "w", 0o755);
  try {
    execFileSync("tar", ["-xzOf", archivePath, "--", member], { stdio: ["ignore", fd, "pipe"] });
  } finally {
    closeSync(fd);
  }
}

function writeAtomic(targetPath: string, data: Uint8Array | string, mode?: number): void {
  mkdirSync(dirname(targetPath), { recursive: true });
  const tmpPath = join(dirname(targetPath), `.${process.pid}.${Date.now()}.tmp`);
  try {
    writeFileSync(tmpPath, data);
    if (mode !== undefined) chmodSync(tmpPath, mode);
    renameSync(tmpPath, targetPath);
  } catch (err) {
    rmSync(tmpPath, { force: true });
    throw err;
  }
}

async function stageAsset(
  staging: string,
  binDir: string,
  home: string,
  downloadBase: string,
  toolName: string,
  spec: ToolSpec,
  asset: ToolAsset,
): Promise<{ binary?: StagedFile; archive?: StagedArchive }> {
  const url = `${downloadBase}/${spec.repo}/releases/download/${spec.version}/${asset.name}`;
  const bytes = await fetchBytes(url, `${toolName} ${spec.version} ${asset.name}`);
  const actual = sha256Hex(bytes);
  if (actual !== asset.sha256) {
    throw new Error(`${toolName} ${asset.name} sha256 mismatch: expected ${asset.sha256}, got ${actual}`);
  }
  const archivePath = join(staging, `${toolName}-${asset.name}`);
  writeFileSync(archivePath, bytes);
  if (asset.bin && asset.archiveMember) {
    assertArchiveEntriesSafe(archivePath);
    const extracted = join(staging, `bin-${asset.bin}`);
    extractArchiveMember(archivePath, asset.archiveMember, extracted);
    return { binary: { source: extracted, target: join(binDir, asset.bin) } };
  }
  if (asset.bin) {
    return { binary: { source: archivePath, target: join(binDir, asset.bin) } };
  }
  assertArchiveEntriesSafe(archivePath);
  return { archive: { archive: archivePath, targetDir: join(home, asset.extractHomeSubdir!) } };
}

function applyStaged(
  binDir: string,
  binaries: StagedFile[],
  archives: StagedArchive[],
  homeFiles: string[],
  githubPathFile?: string,
): void {
  mkdirSync(binDir, { recursive: true });
  for (const item of binaries) {
    writeAtomic(item.target, readFileSync(item.source), 0o755);
  }
  for (const item of archives) {
    mkdirSync(item.targetDir, { recursive: true });
    execFileSync("tar", ["-xzf", item.archive, "--no-same-owner", "-C", item.targetDir]);
  }
  for (const file of homeFiles) {
    mkdirSync(dirname(file), { recursive: true });
    if (!existsSync(file)) writeFileSync(file, "");
  }
  if (githubPathFile) appendFileSync(githubPathFile, `${binDir}\n`);
}

async function stageTool(
  staging: string,
  binDir: string,
  home: string,
  downloadBase: string,
  toolName: string,
  spec: ToolSpec,
): Promise<{ binaries: StagedFile[]; archives: StagedArchive[]; homeFiles: string[] }> {
  const binaries: StagedFile[] = [];
  const archives: StagedArchive[] = [];
  for (const asset of spec.assets) {
    const staged = await stageAsset(staging, binDir, home, downloadBase, toolName, spec, asset);
    if (staged.binary) binaries.push(staged.binary);
    if (staged.archive) archives.push(staged.archive);
  }
  const homeFiles = (spec.homeFiles ?? []).map((rel) => join(home, rel));
  return { binaries, archives, homeFiles };
}

export async function installTools(options: InstallOptions = {}): Promise<void> {
  const manifest = loadManifest(options.manifestPath ?? DEFAULT_MANIFEST);
  const dest = resolve(options.dest ?? join(tmpdir(), "reclarity-ci-tools"));
  const home = resolve(options.home ?? homedir());
  const downloadBase = (options.downloadBase ?? DEFAULT_DOWNLOAD_BASE).replace(/\/+$/, "");
  const binDir = join(dest, "bin");
  const staging = mkdtempSync(join(tmpdir(), "reclarity-ci-tools-"));
  try {
    const binaries: StagedFile[] = [];
    const archives: StagedArchive[] = [];
    const homeFiles: string[] = [];
    for (const [toolName, spec] of Object.entries(manifest)) {
      const staged = await stageTool(staging, binDir, home, downloadBase, toolName, spec);
      binaries.push(...staged.binaries);
      archives.push(...staged.archives);
      homeFiles.push(...staged.homeFiles);
    }
    applyStaged(binDir, binaries, archives, homeFiles, options.githubPathFile ?? process.env.GITHUB_PATH);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

function replaceVersion(text: string, oldVersion: string, newVersion: string): string {
  return oldVersion === newVersion ? text : text.replaceAll(oldVersion, newVersion);
}

function parseDigest(digest: string | null | undefined): string | null {
  if (typeof digest !== "string") return null;
  const match = /^sha256:([0-9a-fA-F]{64})$/.exec(digest);
  return match ? match[1]!.toLowerCase() : null;
}

async function resolveAssetSha256(
  toolName: string,
  tag: string,
  found: ReleaseAsset,
  downloadOrigin: string,
): Promise<string> {
  const digest = parseDigest(found.digest);
  if (digest) return digest;
  if (!found.browser_download_url) {
    throw new Error(`${toolName} ${tag}: asset ${found.name} lacks digest and download URL`);
  }
  const parsed = new URL(found.browser_download_url);
  if (parsed.origin !== downloadOrigin) {
    throw new Error(`refusing asset download from unexpected origin: ${parsed.origin}`);
  }
  return sha256Hex(await fetchBytes(found.browser_download_url, `${toolName} ${tag} ${found.name}`));
}

async function resolveReleaseAsset(
  toolName: string,
  currentVersion: string,
  release: ReleasePayload,
  asset: ToolAsset,
  downloadOrigin: string,
): Promise<ToolAsset> {
  const nextName = replaceVersion(asset.name, currentVersion, release.tag_name);
  const found = release.assets.find((item) => item.name === nextName);
  if (!found) {
    throw new Error(`${toolName} ${release.tag_name}: missing asset ${nextName}`);
  }
  const sha256 = await resolveAssetSha256(toolName, release.tag_name, found, downloadOrigin);
  const nextAsset: ToolAsset = { ...asset, name: nextName, sha256 };
  if (asset.archiveMember) {
    nextAsset.archiveMember = replaceVersion(asset.archiveMember, currentVersion, release.tag_name);
  }
  return nextAsset;
}

async function fetchRelease(
  toolName: string,
  repo: string,
  apiBase: string,
  version?: string,
): Promise<ReleasePayload> {
  const suffix = version ? `tags/${encodeURIComponent(version)}` : "latest";
  const res = await fetch(`${apiBase}/repos/${repo}/releases/${suffix}`, { headers: authHeaders() });
  if (!res.ok) {
    throw new Error(`failed to read release for ${toolName}: HTTP ${res.status}`);
  }
  const release = (await res.json()) as ReleasePayload;
  assertPattern(release.tag_name, VERSION_RE, `${toolName}: invalid release tag ${release.tag_name}`);
  if (!Array.isArray(release.assets)) {
    throw new Error(`${toolName}: release payload missing assets`);
  }
  return release;
}

async function bumpOneTool(
  name: string,
  current: ToolSpec,
  apiBase: string,
  downloadOrigin: string,
  version?: string,
): Promise<{ spec: ToolSpec; changed: boolean; line: string }> {
  const release = await fetchRelease(name, current.repo, apiBase, version);
  const assets: ToolAsset[] = [];
  for (const asset of current.assets) {
    assets.push(await resolveReleaseAsset(name, current.version, release, asset, downloadOrigin));
  }
  const spec = { ...current, version: release.tag_name, assets };
  const changed = JSON.stringify(spec) !== JSON.stringify(current);
  const line = changed ? `${name}: ${current.version} -> ${release.tag_name}` : `${name}: ${current.version} (up to date)`;
  return { spec, changed, line };
}

export async function bumpTools(options: BumpOptions = {}): Promise<{ changed: string[]; summary: string[] }> {
  if (options.version && !options.tool) {
    throw new Error("--version requires --tool");
  }
  const manifestPath = options.manifestPath ?? DEFAULT_MANIFEST;
  const manifest = loadManifest(manifestPath);
  const apiBase = (options.apiBase ?? DEFAULT_API_BASE).replace(/\/+$/, "");
  const downloadOrigin = new URL(options.downloadBase ?? DEFAULT_DOWNLOAD_BASE).origin;
  const targets = options.tool ? [options.tool] : Object.keys(manifest);
  const nextManifest: ToolsManifest = structuredClone(manifest);
  const changed: string[] = [];
  const summary: string[] = [];
  for (const name of targets) {
    const current = manifest[name];
    if (!current) throw new Error(`unknown tool: ${name}`);
    const result = await bumpOneTool(name, current, apiBase, downloadOrigin, options.version);
    nextManifest[name] = result.spec;
    summary.push(result.line);
    if (result.changed) changed.push(name);
  }
  validateManifest(nextManifest);
  if (!options.check && changed.length > 0) {
    writeAtomic(manifestPath, `${JSON.stringify(nextManifest, null, 2)}\n`);
  }
  return { changed, summary };
}

function readFlag(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) {
    throw new Error(`${flag} requires a value`);
  }
  return value;
}

async function main(argv: string[]): Promise<void> {
  const [command, ...rest] = argv;
  if (command === "install") {
    await installTools({
      manifestPath: readFlag(rest, "--manifest"),
      dest: readFlag(rest, "--dest"),
      home: readFlag(rest, "--home"),
      downloadBase: readFlag(rest, "--download-base"),
      githubPathFile: readFlag(rest, "--github-path"),
    });
    return;
  }
  if (command === "bump") {
    const check = rest.includes("--check");
    const result = await bumpTools({
      manifestPath: readFlag(rest, "--manifest"),
      tool: readFlag(rest, "--tool"),
      version: readFlag(rest, "--version"),
      apiBase: readFlag(rest, "--api-base"),
      downloadBase: readFlag(rest, "--download-base"),
      check,
    });
    for (const line of result.summary) console.log(line);
    if (check && result.changed.length > 0) process.exitCode = 1;
    return;
  }
  throw new Error("usage: bun scripts/ci-tools.ts <install|bump> [options]");
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`ci-tools: ${message}`);
    process.exit(1);
  });
}
