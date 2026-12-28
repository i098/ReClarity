#!/usr/bin/env bun
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { versionsIn } from "./check-new.ts";
import { isBot } from "./close-superseded.ts";

export interface OpenPull {
  number: number;
  title: string;
  head: { ref: string };
  user: { login: string } | null;
}

export interface ClosedPull {
  number: number;
  merged_at: string | null;
  head: { ref: string; sha: string };
}

export interface BranchRef {
  name: string;
  sha: string;
}

export interface BranchCommit {
  author: { login: string } | null;
}

const VERSION_PATTERN = /^\d+(?:\.\d+)*$/;
const PREFIX_PATTERN = /^[A-Za-z0-9._/-]+$/;
const RESULT_FILE_PATTERN = /^bla-(\d+(?:\.\d+)*)\.json$/;

export function recordedVersions(dir: string): Set<string> {
  const out = new Set<string>();
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    const match = RESULT_FILE_PATTERN.exec(name);
    if (match?.[1]) out.add(match[1]);
    const parsed = JSON.parse(readFileSync(join(dir, name), "utf8")) as Record<string, unknown>;
    for (const version of versionsIn(parsed)) out.add(version);
  }
  return out;
}

export function pendingReason(input: {
  version: string;
  prefix: string;
  recorded: ReadonlySet<string>;
  branches: readonly string[];
  openPulls: readonly OpenPull[];
}): string | null {
  const { version, prefix, recorded, branches, openPulls } = input;
  if (recorded.has(version)) return `recorded ${version}`;
  const branch = `${prefix}-${version}`;
  if (branches.includes(branch)) return `branch ${branch} exists`;
  const titlePrefix = `BLA ${version}: `;
  const pull = openPulls.find(
    (item) =>
      item.head.ref === branch ||
      (item.user !== null && isBot(item.user.login) && item.title.startsWith(titlePrefix)),
  );
  if (pull) return `open PR #${pull.number}`;
  return null;
}

export function isFinishedBranch(input: {
  branch: string;
  branchSha: string;
  prefix: string;
  recorded: ReadonlySet<string>;
  openPulls: readonly OpenPull[];
  closedPulls: readonly ClosedPull[];
  commits: readonly BranchCommit[];
}): boolean {
  const { branch, branchSha, prefix, recorded, openPulls, closedPulls, commits } = input;
  const head = `${prefix}-`;
  if (!branch.startsWith(head)) return false;
  const version = branch.slice(head.length);
  if (!VERSION_PATTERN.test(version)) return false;
  if (!recorded.has(version)) return false;
  if (openPulls.some((pull) => pull.head.ref === branch)) return false;
  if (closedPulls.some((pull) => pull.head.ref === branch && pull.merged_at !== null && pull.head.sha === branchSha)) {
    return true;
  }
  return commits.every((commit) => commit.author !== null && isBot(commit.author.login));
}

function flagValue(args: readonly string[], name: string): string | undefined {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  return args[index + 1];
}

function requireValid(version: string | undefined, prefix: string): { version?: string; prefix: string } {
  if (!PREFIX_PATTERN.test(prefix) || prefix.includes("..") || prefix.endsWith("/")) {
    throw new Error(`invalid branch prefix: ${prefix}`);
  }
  if (version !== undefined && !VERSION_PATTERN.test(version)) {
    throw new Error(`invalid BLA version: ${version}`);
  }
  return { version, prefix };
}

async function runGh(args: string[]): Promise<string> {
  const proc = Bun.spawn(["gh", ...args], { stdout: "pipe", stderr: "pipe" });
  const [code, stdout, stderr] = await Promise.all([
    proc.exited,
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ]);
  if (code !== 0) {
    throw new Error(stderr.trim() || `gh exited with code ${code}`);
  }
  return stdout;
}

async function ghArray<T>(path: string): Promise<T[]> {
  const raw = await runGh(["api", path, "--paginate", "--slurp"]);
  const pages = JSON.parse(raw) as unknown[];
  return pages.flatMap((page) => (Array.isArray(page) ? (page as T[]) : []));
}

async function matchingBranches(repo: string, prefix: string): Promise<BranchRef[]> {
  const refs = await ghArray<{ ref: string; object: { sha: string } }>(
    `repos/${repo}/git/matching-refs/heads/${prefix}-`,
  );
  return refs
    .filter((item) => item.ref.startsWith("refs/heads/"))
    .map((item) => ({ name: item.ref.slice("refs/heads/".length), sha: item.object.sha }));
}

async function listPulls<T>(repo: string, query: string): Promise<T[]> {
  return ghArray<T>(`repos/${repo}/pulls?${query}&per_page=100`);
}

async function compareCommits(repo: string, base: string, branch: string): Promise<BranchCommit[]> {
  const raw = await runGh(["api", `repos/${repo}/compare/${base}...${branch}`]);
  const parsed = JSON.parse(raw) as { commits?: BranchCommit[] };
  return parsed.commits ?? [];
}

async function runPrune(options: {
  repo: string;
  owner: string;
  prefix: string;
  base: string;
  resultsDir: string;
  dryRun: boolean;
}): Promise<number> {
  const { repo, owner, prefix, base, resultsDir, dryRun } = options;
  const recorded = recordedVersions(resultsDir);
  const branches = await matchingBranches(repo, prefix);
  const openPulls = await listPulls<OpenPull>(repo, "state=open");
  for (const ref of branches) {
    const version = ref.name.startsWith(`${prefix}-`) ? ref.name.slice(prefix.length + 1) : "";
    if (!VERSION_PATTERN.test(version) || !recorded.has(version)) continue;
    if (openPulls.some((pull) => pull.head.ref === ref.name)) continue;
    const closedPulls = await listPulls<ClosedPull>(repo, `state=closed&head=${owner}:${ref.name}`);
    const mergedMatch = closedPulls.some(
      (pull) => pull.head.ref === ref.name && pull.merged_at !== null && pull.head.sha === ref.sha,
    );
    const commits = mergedMatch ? [] : await compareCommits(repo, base, ref.name);
    const finished = isFinishedBranch({
      branch: ref.name,
      branchSha: ref.sha,
      prefix,
      recorded,
      openPulls,
      closedPulls,
      commits,
    });
    if (!finished) continue;
    console.log(`${dryRun ? "would prune" : "prune"} ${ref.name}`);
    if (!dryRun) await runGh(["api", "-X", "DELETE", `repos/${repo}/git/refs/heads/${ref.name}`]);
  }
  return 0;
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const prune = args.includes("--prune");
  const dryRun = args.includes("--dry-run");
  const repo = flagValue(args, "--repo") ?? process.env.GITHUB_REPOSITORY ?? "";
  const prefix = flagValue(args, "--prefix") ?? "auto/bla";
  const base = flagValue(args, "--base") ?? "main";
  const resultsDir = flagValue(args, "--results") ?? join(import.meta.dir, "results");
  const rawVersion = flagValue(args, "--version");
  if (!repo.includes("/")) throw new Error(`missing or invalid repository: ${repo}`);
  const owner = repo.split("/")[0] ?? "";
  const { version } = requireValid(prune ? undefined : rawVersion, prefix);
  if (prune) return runPrune({ repo, owner, prefix, base, resultsDir, dryRun });
  if (!version) throw new Error("usage: pending-version.ts --version <ver> [--prefix <prefix>] [--repo <owner/repo>] [--results <dir>]");
  const recorded = recordedVersions(resultsDir);
  if (recorded.has(version)) {
    console.log(`skip: recorded ${version}`);
    return 0;
  }
  const branches = (await matchingBranches(repo, prefix)).map((ref) => ref.name);
  const openPulls = await listPulls<OpenPull>(repo, "state=open");
  const reason = pendingReason({ version, prefix, recorded, branches, openPulls });
  if (reason !== null) {
    console.log(`skip: ${reason}`);
    return 0;
  }
  console.log(`run: ${version}`);
  return 2;
}

if (import.meta.main) {
  main().then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    },
  );
}
