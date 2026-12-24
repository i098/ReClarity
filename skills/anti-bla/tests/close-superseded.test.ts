// Intent: bla-newest.yml must close the bot's BLA issues and PRs that a newer version replaces, and keep the
// newest version's items, anything a person wrote, and any branch with a person's commit.
import { expect, test } from "bun:test";
import { superseded, type Item } from "../../../docs/benchmark/close-superseded.ts";

// Shapes as `gh pr list --json number,title,author,comments,headRefName,commits` returns them for ReClarity.
const pr = (n: number, v: string, extra: Partial<Item> = {}): Item => ({
  number: n,
  title: `BLA ${v}: record the benchmark and bump the patch version`,
  author: { login: "app/github-actions" },
  comments: [],
  headRefName: `auto/bla-${v}`,
  commits: [{ authors: [{ login: "github-actions[bot]" }] }],
  ...extra,
});
const issue = (n: number, v: string, extra: Partial<Item> = {}): Item => ({
  number: n,
  title: `BLA ${v}: patch ReClarity and record the benchmark`,
  author: { login: "app/github-actions" },
  comments: [],
  ...extra,
});
const numbers = (items: Item[]) => items.map((i) => i.number);

test("closes older bot PRs and issues and keeps the new version's own", () => {
  expect(numbers(superseded([pr(277, "3.10.21"), pr(275, "3.10.20"), pr(243, "3.10.12")], "3.10.21"))).toEqual([275, 243]);
  expect(numbers(superseded([issue(276, "3.10.21"), issue(274, "3.10.20"), issue(222, "3.10.5")], "3.10.21"))).toEqual([274, 222]);
});

test("compares versions by number, not text", () => {
  expect(numbers(superseded([pr(243, "3.10.12"), pr(226, "3.10.9")], "3.10.10"))).toEqual([226]);
});

test("keeps an item a person commented on", () => {
  const commented = issue(274, "3.10.20", { comments: [{ author: { login: "i098" } }] });
  const botOnly = issue(272, "3.10.19", { comments: [{ author: { login: "github-actions" } }] });
  expect(numbers(superseded([commented, botOnly], "3.10.21"))).toEqual([272]);
});

test("keeps a PR whose branch holds a person's commit", () => {
  const touched = pr(275, "3.10.20", { commits: [{ authors: [{ login: "github-actions[bot]" }] }, { authors: [{ login: "i098" }] }] });
  expect(numbers(superseded([touched, pr(273, "3.10.19")], "3.10.21"))).toEqual([273]);
});

test("keeps items a person opened or that are not BLA version items", () => {
  const byPerson = issue(280, "3.10.1", { author: { login: "i098" } });
  const dependabot: Item = { ...pr(271, "0"), title: "chore(deps-dev): bump typescript from 7.0.2 to 7.1.2", author: { login: "app/dependabot" }, headRefName: "dependabot/bun/typescript-7.1.2" };
  const otherBranch = pr(281, "3.10.2", { headRefName: "fix/bla-3.10.2" });
  expect(superseded([byPerson, dependabot, otherBranch], "3.10.21")).toEqual([]);
});
