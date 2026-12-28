// Intent: bla-newest.yml must close the bot's BLA issues and PRs that a newer version replaces, and keep the
// newest version's items, anything a person wrote, and any branch with a person's commit.
import { expect, test } from "bun:test";
import { botLogins, superseded, type Item } from "../../../docs/benchmark/close-superseded.ts";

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

test("recognizes items opened by the configured GitHub App slug and still keeps human items", () => {
  const logins = botLogins("reclarity-bla");
  const appPr = pr(299, "3.15.0", {
    author: { login: "app/reclarity-bla" },
    comments: [{ author: { login: "reclarity-bla[bot]" } }],
    commits: [{ authors: [{ login: "reclarity-bla[bot]" }] }],
  });
  const humanComment = pr(300, "3.15.0", {
    author: { login: "app/reclarity-bla" },
    comments: [{ author: { login: "i098" } }],
    commits: [{ authors: [{ login: "reclarity-bla[bot]" }] }],
  });
  const legacyPr = pr(297, "3.14.0");
  expect(numbers(superseded([appPr, humanComment, legacyPr], "3.16.0", logins))).toEqual([299, 297]);
  expect(botLogins(" ")).toEqual(["github-actions[bot]", "app/github-actions", "github-actions"]);
  expect(botLogins("app/reclarity-bla")).toEqual(logins);
  expect(botLogins("reclarity-bla[bot]")).toEqual(logins);
});

function buildBoundedCases(): Array<{ item: Item; expected: boolean }> {
  const allowedLogins = botLogins("reclarity-bla");
  const isAllowed = (login: string) => allowedLogins.includes(login);
  const authors = ["app/github-actions", "app/reclarity-bla", "i098", "app/dependabot"];
  const versions = ["3.14.0", "3.15.0", "3.16.0"];
  const commentActors = [null, "github-actions[bot]", "reclarity-bla[bot]", "i098"];
  const commitActors = ["github-actions[bot]", "reclarity-bla[bot]", "i098"];
  const branches = ["auto/bla-3.14.0", "fix/bla-3.14.0"];

  const tuples = authors.flatMap((author) =>
    versions.flatMap((version) =>
      commentActors.flatMap((commentActor) =>
        commitActors.flatMap((commitActor) =>
          branches.map((branch) => ({ author, version, commentActor, commitActor, branch })),
        ),
      ),
    ),
  );

  return tuples.map(({ author, version, commentActor, commitActor, branch }, index) => ({
    item: {
      number: index,
      title: `BLA ${version}: record the benchmark and bump the patch version`,
      author: { login: author },
      comments: commentActor ? [{ author: { login: commentActor } }] : [],
      headRefName: branch,
      commits: [{ authors: [{ login: commitActor }] }],
    },
    expected:
      version === "3.14.0" &&
      isAllowed(author) &&
      (commentActor === null || isAllowed(commentActor)) &&
      branch.startsWith("auto/bla-") &&
      isAllowed(commitActor),
  }));
}

test("bounded check: superseded accepts only bot-authored, older, auto/bla-, untouched items", () => {
  const allowedLogins = botLogins("reclarity-bla");
  const cases = buildBoundedCases();
  expect(cases.length).toBe(288);
  for (const { item, expected } of cases) {
    expect(superseded([item], "3.15.0", allowedLogins).length === 1).toBe(expected);
  }
});
