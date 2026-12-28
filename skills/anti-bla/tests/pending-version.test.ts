import { expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  isFinishedBranch,
  pendingReason,
  recordedVersions,
  type BranchCommit,
  type ClosedPull,
  type OpenPull,
} from "../../../docs/benchmark/pending-version.ts";

const repoRoot = join(import.meta.dir, "../../..");
const scriptPath = join(repoRoot, "docs/benchmark/pending-version.ts");

function makeOpenPull(number: number, headRef: string, title: string, login: string | null): OpenPull {
  return { number, title, head: { ref: headRef }, user: login === null ? null : { login } };
}

function makeTempDir(name: string): string {
  return mkdtempSync(join(import.meta.dir, `.${name}`));
}

function writeFakeGh(dir: string, logPath: string, responses: Record<string, { code: number; body: string }>): void {
  const mapPath = join(dir, "gh-responses.json");
  writeFileSync(mapPath, JSON.stringify(responses));
  const script = `#!${process.execPath}
import { appendFileSync, readFileSync } from "node:fs";
const args = process.argv.slice(2);
appendFileSync(${JSON.stringify(logPath)}, JSON.stringify(args) + "\\n");
const responses = JSON.parse(readFileSync(${JSON.stringify(mapPath)}, "utf8"));
const key = args.join(" ");
for (const [pattern, reply] of Object.entries(responses)) {
  if (key.includes(pattern)) {
    if (reply.code !== 0) {
      console.error(reply.body);
      process.exit(reply.code);
    }
    console.log(reply.body);
    process.exit(0);
  }
}
console.error("unmatched gh invocation: " + key);
process.exit(1);
`;
  const ghPath = join(dir, "gh");
  writeFileSync(ghPath, script);
  chmodSync(ghPath, 0o755);
}

async function runCli(args: string[], fakeBinDir: string): Promise<{ code: number; stdout: string; stderr: string }> {
  const proc = Bun.spawn([process.execPath, scriptPath, ...args], {
    cwd: repoRoot,
    env: { ...process.env, PATH: `${fakeBinDir}:${process.env.PATH ?? ""}` },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [code, stdout, stderr] = await Promise.all([
    proc.exited,
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ]);
  return { code, stdout: stdout.trim(), stderr: stderr.trim() };
}

test("recordedVersions reads filename versions, top-level bla, and versions keys", () => {
  const dir = makeTempDir("pv-rec-");
  try {
    writeFileSync(join(dir, "bla-3.14.0.json"), JSON.stringify({ versions: { "3.14.0": {} } }));
    writeFileSync(join(dir, "bla-3.7.0.json"), JSON.stringify({ bla: "3.7.0" }));
    writeFileSync(join(dir, "bla-3.15.0.json"), JSON.stringify({}));
    writeFileSync(join(dir, "after.json"), JSON.stringify({ versions: { "3.2.1": {}, "3.5.9": {} } }));
    writeFileSync(join(dir, "notes.txt"), "ignored");
    const found = [...recordedVersions(dir)].sort();
    expect(found).toEqual(["3.14.0", "3.15.0", "3.2.1", "3.5.9", "3.7.0"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("bounded check: pendingReason matches every combination of recorded, branch, and open PR states", () => {
  const version = "3.16.0";
  const prefix = "auto/bla";
  const branch = `${prefix}-${version}`;
  const recordedCases: { label: string; set: Set<string>; hits: boolean }[] = [
    { label: "none", set: new Set(), hits: false },
    { label: "other", set: new Set(["3.15.0"]), hits: false },
    { label: "target", set: new Set([version]), hits: true },
  ];
  const branchCases: { label: string; list: string[]; hits: boolean }[] = [
    { label: "none", list: [], hits: false },
    { label: "other-version", list: [`${prefix}-3.15.0`], hits: false },
    { label: "other-prefix", list: [`dry/bla-${version}`], hits: false },
    { label: "suffix-collision", list: [`${branch}-extra`], hits: false },
    { label: "target", list: [branch], hits: true },
  ];
  const pullCases: { label: string; list: OpenPull[]; hits: boolean }[] = [
    { label: "none", list: [], hits: false },
    { label: "other-version", list: [makeOpenPull(297, `${prefix}-3.15.0`, "BLA 3.15.0: record", "github-actions[bot]")], hits: false },
    { label: "human-title-only", list: [makeOpenPull(301, "fix/bla-3.16.0", `BLA ${version}: patch`, "i098")], hits: false },
    { label: "null-user-title-only", list: [makeOpenPull(302, "fix/bla-3.16.0", `BLA ${version}: patch`, null)], hits: false },
    { label: "matching-head", list: [makeOpenPull(303, branch, "Custom title", "i098")], hits: true },
    { label: "bot-matching-title", list: [makeOpenPull(304, "other/branch", `BLA ${version}: record`, "github-actions[bot]")], hits: true },
    { label: "app-bot-matching-title", list: [makeOpenPull(305, "other/branch", `BLA ${version}: record`, "app/github-actions")], hits: true },
  ];

  let count = 0;
  for (const rec of recordedCases) {
    for (const br of branchCases) {
      for (const pr of pullCases) {
        count += 1;
        const result = pendingReason({
          version,
          prefix,
          recorded: rec.set,
          branches: br.list,
          openPulls: pr.list,
        });
        const expectedSkip = rec.hits || br.hits || pr.hits;
        if (expectedSkip) {
          expect(result).not.toBeNull();
          if (rec.hits) expect(result).toBe(`recorded ${version}`);
          else if (br.hits) expect(result).toBe(`branch ${branch} exists`);
          else expect(result).toBe(`open PR #${pr.list[0]!.number}`);
        } else {
          expect(result).toBeNull();
        }
      }
    }
  }
  expect(count).toBe(105);
});

test("bounded check: isFinishedBranch matches every combination of branch shape, record, PR, and commit state", () => {
  const prefix = "auto/bla";
  const branch = "auto/bla-3.15.0";
  const sha = "c4ddb6a114c4b01da831865b9191057497150c23";
  const branchCases = [
    { name: branch, valid: true },
    { name: "dry/bla-3.15.0", valid: false },
    { name: "auto/bla-3.15.0-hotfix", valid: false },
    { name: "auto/bla", valid: false },
  ];
  const recordedCases = [false, true];
  const openCases: { open: OpenPull[]; hasOpen: boolean }[] = [
    { open: [], hasOpen: false },
    { open: [makeOpenPull(297, branch, "BLA 3.15.0: record", "github-actions[bot]")], hasOpen: true },
  ];
  const closedCases: { closed: ClosedPull[]; mergedMatch: boolean }[] = [
    { closed: [], mergedMatch: false },
    { closed: [{ number: 284, merged_at: null, head: { ref: branch, sha } }], mergedMatch: false },
    { closed: [{ number: 297, merged_at: "2026-12-28T13:21:37Z", head: { ref: branch, sha: "0000000" } }], mergedMatch: false },
    { closed: [{ number: 297, merged_at: "2026-12-28T13:21:37Z", head: { ref: branch, sha } }], mergedMatch: true },
  ];
  const commitCases: { commits: BranchCommit[]; botOnly: boolean }[] = [
    { commits: [], botOnly: true },
    { commits: [{ author: { login: "github-actions[bot]" } }], botOnly: true },
    { commits: [{ author: { login: "github-actions[bot]" } }, { author: { login: "i098" } }], botOnly: false },
    { commits: [{ author: null }], botOnly: false },
  ];

  let count = 0;
  for (const br of branchCases) {
    for (const isRecorded of recordedCases) {
      for (const op of openCases) {
        for (const cl of closedCases) {
          for (const cm of commitCases) {
            count += 1;
            const recorded = isRecorded ? new Set(["3.15.0"]) : new Set<string>();
            const actual = isFinishedBranch({
              branch: br.name,
              branchSha: sha,
              prefix,
              recorded,
              openPulls: op.open,
              closedPulls: cl.closed,
              commits: cm.commits,
            });
            const expected = br.valid && isRecorded && !op.hasOpen && (cl.mergedMatch || cm.botOnly);
            expect(actual).toBe(expected);
          }
        }
      }
    }
  }
  expect(count).toBe(256);
});

test("CLI skips recorded version without calling gh", async () => {
  const dir = makeTempDir("pv-cli-rec-");
  const logPath = join(dir, "gh.log");
  try {
    const resultsDir = join(dir, "results");
    const fakeBin = join(dir, "bin");
    mkdirSync(resultsDir);
    mkdirSync(fakeBin);
    writeFileSync(join(resultsDir, "bla-3.15.0.json"), JSON.stringify({ versions: { "3.15.0": {} } }));
    writeFakeGh(fakeBin, logPath, {});
    const res = await runCli(["--version", "3.15.0", "--repo", "i098/ReClarity", "--results", resultsDir], fakeBin);
    expect(res.code).toBe(0);
    expect(res.stdout).toBe("skip: recorded 3.15.0");
    expect(() => readFileSync(logPath, "utf8")).toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("CLI skips existing branch and open PR, runs when clear, and fails loudly on gh error", async () => {
  const dir = makeTempDir("pv-cli-");
  try {
    const resultsDir = join(dir, "results");
    mkdirSync(resultsDir);

    const branchBin = join(dir, "branch-bin");
    mkdirSync(branchBin);
    writeFakeGh(branchBin, join(dir, "branch.log"), {
      "matching-refs/heads/auto/bla-": {
        code: 0,
        body: JSON.stringify([[{ ref: "refs/heads/auto/bla-3.16.0", object: { sha: "aaa" } }]]),
      },
      "pulls?state=open": { code: 0, body: JSON.stringify([[]]) },
    });
    const branchRes = await runCli(["--version", "3.16.0", "--repo", "i098/ReClarity", "--results", resultsDir], branchBin);
    expect(branchRes.code).toBe(0);
    expect(branchRes.stdout).toBe("skip: branch auto/bla-3.16.0 exists");

    const prBin = join(dir, "pr-bin");
    mkdirSync(prBin);
    writeFakeGh(prBin, join(dir, "pr.log"), {
      "matching-refs/heads/auto/bla-": { code: 0, body: JSON.stringify([[]]) },
      "pulls?state=open": {
        code: 0,
        body: JSON.stringify([[makeOpenPull(300, "other/head", "BLA 3.16.0: record", "github-actions[bot]")]]),
      },
    });
    const prRes = await runCli(["--version", "3.16.0", "--repo", "i098/ReClarity", "--results", resultsDir], prBin);
    expect(prRes.code).toBe(0);
    expect(prRes.stdout).toBe("skip: open PR #300");

    const clearBin = join(dir, "clear-bin");
    mkdirSync(clearBin);
    writeFakeGh(clearBin, join(dir, "clear.log"), {
      "matching-refs/heads/auto/bla-": { code: 0, body: JSON.stringify([[]]) },
      "pulls?state=open": { code: 0, body: JSON.stringify([[]]) },
    });
    const clearRes = await runCli(["--version", "3.16.0", "--repo", "i098/ReClarity", "--results", resultsDir], clearBin);
    expect(clearRes.code).toBe(2);
    expect(clearRes.stdout).toBe("run: 3.16.0");

    const errBin = join(dir, "err-bin");
    mkdirSync(errBin);
    writeFakeGh(errBin, join(dir, "err.log"), {
      "matching-refs/heads/auto/bla-": { code: 1, body: "HTTP 502 Bad Gateway" },
    });
    const errRes = await runCli(["--version", "3.16.0", "--repo", "i098/ReClarity", "--results", resultsDir], errBin);
    expect(errRes.code).toBe(1);
    expect(errRes.stderr).toContain("502");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function makePruneResponses(): Record<string, { code: number; body: string }> {
  return {
    "-X DELETE repos/i098/ReClarity/git/refs/heads/": { code: 0, body: "" },
    "matching-refs/heads/auto/bla-": {
      code: 0,
      body: JSON.stringify([
        [
          { ref: "refs/heads/auto/bla-3.14.0", object: { sha: "9aa8730" } },
          { ref: "refs/heads/auto/bla-3.15.0", object: { sha: "c4ddb6a" } },
          { ref: "refs/heads/auto/bla-3.16.0", object: { sha: "1111111" } },
          { ref: "refs/heads/auto/bla-3.17.0", object: { sha: "2222222" } },
          { ref: "refs/heads/auto/bla-3.18.0", object: { sha: "3333333" } },
        ],
      ]),
    },
    "pulls?state=open": {
      code: 0,
      body: JSON.stringify([[makeOpenPull(305, "auto/bla-3.16.0", "BLA 3.16.0: record", "github-actions[bot]")]]),
    },
    "head=i098:auto/bla-3.14.0": {
      code: 0,
      body: JSON.stringify([[{ number: 284, merged_at: null, head: { ref: "auto/bla-3.14.0", sha: "9aa8730" } }]]),
    },
    "compare/main...auto/bla-3.14.0": {
      code: 0,
      body: JSON.stringify({ commits: [{ author: { login: "github-actions[bot]" } }] }),
    },
    "head=i098:auto/bla-3.15.0": {
      code: 0,
      body: JSON.stringify([[{ number: 297, merged_at: "2026-12-28T13:21:37Z", head: { ref: "auto/bla-3.15.0", sha: "c4ddb6a" } }]]),
    },
    "head=i098:auto/bla-3.17.0": {
      code: 0,
      body: JSON.stringify([[{ number: 306, merged_at: null, head: { ref: "auto/bla-3.17.0", sha: "2222222" } }]]),
    },
    "compare/main...auto/bla-3.17.0": {
      code: 0,
      body: JSON.stringify({ commits: [{ author: { login: "i098" } }] }),
    },
  };
}

test("CLI --prune --dry-run selects merged and closed bot-only branches while protecting open and human branches", async () => {
  const dir = makeTempDir("pv-prune-");
  const logPath = join(dir, "prune.log");
  try {
    const resultsDir = join(dir, "results");
    const fakeBin = join(dir, "bin");
    mkdirSync(resultsDir);
    mkdirSync(fakeBin);
    for (const ver of ["3.14.0", "3.15.0", "3.16.0", "3.17.0"]) {
      writeFileSync(join(resultsDir, `bla-${ver}.json`), JSON.stringify({ versions: { [ver]: {} } }));
    }
    const responses = makePruneResponses();
    writeFakeGh(fakeBin, logPath, responses);
    const res = await runCli(["--prune", "--dry-run", "--repo", "i098/ReClarity", "--results", resultsDir], fakeBin);
    expect(res.code).toBe(0);
    expect(res.stdout.split("\n")).toEqual(["would prune auto/bla-3.14.0", "would prune auto/bla-3.15.0"]);
    expect(readFileSync(logPath, "utf8")).not.toContain("DELETE");

    const delLog = join(dir, "del.log");
    const delBin = join(dir, "del-bin");
    mkdirSync(delBin);
    writeFakeGh(delBin, delLog, responses);
    const delRes = await runCli(["--prune", "--repo", "i098/ReClarity", "--results", resultsDir], delBin);
    expect(delRes.code).toBe(0);
    expect(delRes.stdout.split("\n")).toEqual(["prune auto/bla-3.14.0", "prune auto/bla-3.15.0"]);
    const logged = readFileSync(delLog, "utf8");
    expect(logged).toContain("repos/i098/ReClarity/git/refs/heads/auto/bla-3.14.0");
    expect(logged).toContain("repos/i098/ReClarity/git/refs/heads/auto/bla-3.15.0");
    expect(logged).not.toContain("refs/heads/auto/bla-3.16.0");
    expect(logged).not.toContain("refs/heads/auto/bla-3.17.0");
    expect(logged).not.toContain("refs/heads/auto/bla-3.18.0");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
