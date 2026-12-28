import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

interface WorkflowStep {
  id?: string;
  name?: string;
  if?: string;
  uses?: string;
  with?: Record<string, unknown>;
  env?: Record<string, unknown>;
  run?: string;
}

interface Workflow {
  on?: Record<string, unknown>;
  permissions?: Record<string, string>;
  jobs?: Record<string, { steps?: WorkflowStep[] }>;
}

const root = join(import.meta.dir, "..", "..", "..");
const loadWorkflow = (name: string): Workflow =>
  Bun.YAML.parse(readFileSync(join(root, ".github", "workflows", name), "utf8")) as Workflow;

const isTokenAction = (step: WorkflowStep) =>
  typeof step.uses === "string" && step.uses.startsWith("actions/create-github-app-token@");

const isRecordStep = (step: WorkflowStep) =>
  typeof step.name === "string" && step.name.startsWith("Record the results");

const isCheckoutStep = (step: WorkflowStep) =>
  typeof step.uses === "string" && step.uses.startsWith("actions/checkout@");

test("bla-newest uses least-privilege GITHUB_TOKEN and does not persist checkout credentials", () => {
  const wf = loadWorkflow("bla-newest.yml");
  expect(wf.permissions).toEqual({ contents: "read" });
  const steps = wf.jobs?.benchmark?.steps ?? [];
  const checkout = steps.find(isCheckoutStep);
  expect(checkout?.with?.["persist-credentials"]).toBe(false);
});

const benchmarkSteps = (): WorkflowStep[] => loadWorkflow("bla-newest.yml").jobs?.benchmark?.steps ?? [];

const permissionInputs = (step: WorkflowStep): Record<string, unknown> =>
  Object.fromEntries(Object.entries(step.with ?? {}).filter(([k]) => k.startsWith("permission-")));

test("bla-newest fails fast when GitHub App settings are missing", () => {
  const steps = benchmarkSteps();
  const verifyIndex = steps.findIndex((s) => s.name === "Verify GitHub App configuration");
  const benchmarkIndex = steps.findIndex((s) => s.name === "Benchmark");
  expect(verifyIndex).toBeGreaterThanOrEqual(0);
  expect(verifyIndex).toBeLessThan(benchmarkIndex);

  const verify = steps[verifyIndex]!;
  expect(verify.if).toBe("steps.early.outputs.version != ''");
  expect(verify.env).toEqual({
    APP_CLIENT_ID: "${{ vars.BLA_BOT_APP_CLIENT_ID }}",
    APP_KEY_SET: "${{ secrets.BLA_BOT_APP_PRIVATE_KEY != '' }}",
  });
});

test("bla-newest mints a scoped SHA-pinned GitHub App token after benchmarking", () => {
  const steps = benchmarkSteps();
  const benchmarkIndex = steps.findIndex((s) => s.name === "Benchmark");
  const tokenIndex = steps.findIndex(isTokenAction);
  const recordIndex = steps.findIndex(isRecordStep);
  expect(tokenIndex).toBeGreaterThan(benchmarkIndex);
  expect(tokenIndex).toBeLessThan(recordIndex);

  const token = steps[tokenIndex]!;
  expect(token.if).toBe("steps.early.outputs.version != ''");
  expect(token.uses).toMatch(/^actions\/create-github-app-token@[0-9a-f]{40}$/);
  expect(token.with?.["app-id"]).toBeUndefined();
  expect(token.with?.["client-id"]).toBe("${{ vars.BLA_BOT_APP_CLIENT_ID }}");
  expect(token.with?.["private-key"]).toBe("${{ secrets.BLA_BOT_APP_PRIVATE_KEY }}");
  expect(permissionInputs(token)).toEqual({
    "permission-contents": "write",
    "permission-issues": "write",
    "permission-pull-requests": "write",
  });
});

test("bla-newest pushes and opens PRs with the app token and never duplicates CI or posts statuses", () => {
  const steps = benchmarkSteps();
  const token = steps.find(isTokenAction)!;
  const record = steps.find(isRecordStep)!;
  expect(token.id).toBeTruthy();
  expect(record.if).toBe("steps.early.outputs.version != ''");
  expect(record.env?.GH_TOKEN).toBe(`\${{ steps.${token.id}.outputs.token }}`);
  expect(record.env?.BOT_APP_SLUG).toBe(`\${{ steps.${token.id}.outputs.app-slug }}`);

  const script = record.run ?? "";
  expect(script).not.toContain("/statuses/");
  expect(script).not.toContain("bun run typecheck");
  expect(script).not.toContain("bun test");
  expect(script).toContain("gh auth git-credential");
  expect(script).toContain("gh pr create");
  expect(script).toContain("close-superseded.ts");
});

test("ci workflow triggers on pull_request and runs typecheck, test, sandbox-nix, and guards", () => {
  const ci = loadWorkflow("ci.yml");
  expect(Object.keys(ci.on ?? {})).toContain("pull_request");
  expect(Object.keys(ci.jobs ?? {}).sort()).toEqual(["guards", "sandbox-nix", "test", "typecheck"]);
});
