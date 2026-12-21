// The output-path rule of anti-bla's sanitize.ts and untrusted-repo-read's isolate.ts, and the write rule of setup-clarity's
// hooks, all come from scripts/lib/path-guard.ts. Seven fixes added its link cases one at a time; this bounded check tries
// every chain of links up to a bound against a plain model of where the system's walk goes.
import { afterAll, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";

const tmp = realpathSync(mkdtempSync(join(tmpdir(), "path-guard-")));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

// `proj` is the target. The home folder is `users/me`, so `users` holds it. Links sit in `away`, the target or home.
const PLACES = ["away", "proj", "users/me"] as const;
const ENDS = ["away", "proj", "users", "users/me"] as const;
type Place = (typeof PLACES)[number];
type End = (typeof ENDS)[number];
interface Layout {
  name: string;
  /** Where each link of the chain sits; link i leads to link i + 1, the last one to `end`. */
  links: { in: Place; relative: boolean }[];
  end: End;
}

const OUTSIDE = "refusing: output must be outside the target and not contain it";
const HOME = "refusing: output must not be the home folder";
const HOLDS_HOME = "refusing: output must not contain the home folder";

// Bound: chains of 0 to 3 links, each link in one of three folders with absolute or relative text, ending in one of four
// folders; each chain is tried as the output itself and with a new folder under it.
function layouts(): Layout[] {
  const all: Layout[] = [];
  const grow = (links: Layout["links"]) => {
    for (const end of ENDS) all.push({ name: `c${all.length}`, links, end });
    if (links.length < 3) for (const where of PLACES) for (const rel of [false, true]) grow([...links, { in: where, relative: rel }]);
  };
  grow([]);
  return all;
}

/** Where the output named by the layout lands, worked out from the layout alone: the folders the walk passes and where it ends. */
function model(l: Layout, sub: boolean) {
  const passes = l.links.map((k) => k.in);
  // The hook does not follow a link at the end of the path (an existing guard test pins this for `src/to-dist`), so a
  // write to the first link itself only passes its folder; a name under it makes the walk follow the whole chain.
  const written = l.links.length > 0 && !sub ? [l.links[0]!.in] : [...passes, l.end];
  const lands = sub ? `${l.end}/new` : l.end;
  const answers: Record<string, string> = { users: HOLDS_HOME, "users/me": HOME };
  const output = [...passes, l.end].includes("proj") ? OUTSIDE : (answers[lands] ?? "accepted");
  return { output, hook: written.includes("proj") ? "blocked" : "allowed" };
}

test("every chain of up to 3 links gives the output check and the hook check the answer the walk model gives", () => {
  const root = join(tmp, "tree");
  for (const d of ["away", "proj", "users/me"]) mkdirSync(join(root, d), { recursive: true });
  const all = layouts();
  const start = (l: Layout) => (l.links.length ? join(root, l.links[0]!.in, `${l.name}-l0`) : join(root, l.end));
  for (const l of all) {
    const paths = l.links.map((k, i) => join(root, k.in, `${l.name}-l${i}`));
    l.links.forEach((k, i) => {
      const to = paths[i + 1] ?? join(root, l.end);
      // A link to its own folder is written `.` when relative, since a link's text cannot be empty.
      symlinkSync(k.relative ? relative(dirname(paths[i]!), to) || "." : to, paths[i]!);
    });
  }
  const outs = all.flatMap((l) => [false, true].map((sub) => ({ l, sub, out: sub ? join(start(l), "new") : start(l) })));
  // Bun reads HOME once at startup, so the checks run in a process whose home is `users/me`.
  const code = `import { checkOutput, removeMadeFolders } from ${JSON.stringify(join(import.meta.dir, "../scripts/lib/path-guard.ts"))};
import { inTarget } from ${JSON.stringify(join(import.meta.dir, "../../setup-clarity/hooks/lib.ts"))};
const { root, outs } = JSON.parse(await Bun.stdin.text());
console.log(JSON.stringify(outs.map((out) => {
  let output = "accepted";
  try { const { o, made } = checkOutput(root + "/proj", out, ${JSON.stringify(HOME)}); removeMadeFolders(o, made); } catch (e) { output = e.message; }
  return { output, hook: inTarget(out, { targets: ["proj"], antiBla: "" }, root) ? "blocked" : "allowed" };
})));`;
  const env = { ...process.env, HOME: join(root, "users/me"), USERPROFILE: join(root, "users/me"), BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0" };
  const p = Bun.spawnSync([process.execPath, "-e", code], { env, stdin: Buffer.from(JSON.stringify({ root, outs: outs.map((c) => c.out) })), stderr: "pipe" });
  expect(p.stderr.toString()).toBe("");
  const got = JSON.parse(p.stdout.toString()) as { output: string; hook: string }[];
  const label = (c: (typeof outs)[number]) => `${c.l.links.map((k) => `${k.in}${k.relative ? " (relative)" : ""}`).concat(c.l.end).join(" -> ")}${c.sub ? " /new" : ""}`;
  expect(outs.map((c, i) => ({ chain: label(c), ...got[i] }))).toEqual(outs.map((c) => ({ chain: label(c), ...model(c.l, c.sub) })));
  expect(outs.length).toBe(2 * (4 + 4 * 6 + 4 * 36 + 4 * 216));
});
