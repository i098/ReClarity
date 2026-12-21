import { afterAll, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { buildAsar, openAsar } from "../scripts/lib/asar.ts";
import { findSentinels } from "../scripts/lib/fuses.ts";
import { through } from "../scripts/lib/path-guard.ts";
import { sanitize } from "../scripts/sanitize.ts";
import { scan } from "../scripts/scan.ts";
import { floodAsar, fuseBinary, plainAsar, readFixture, sandboxWorks } from "./fixtures/make.ts";

const tmp = mkdtempSync(join(tmpdir(), "antibla-san-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const sha = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");

describe("sanitize", () => {
  test("ASAR: drops flood entries, keeps real files byte for byte, leaves the original alone", () => {
    const src = join(tmp, "app.asar");
    writeFileSync(src, floodAsar(150));
    const before = sha(src);
    const r = sanitize(src, join(tmp, "out1"));
    expect(sha(src)).toBe(before);
    const out = openAsar(join(tmp, "out1", "app.asar"));
    expect(out.files.map((f) => f.path).sort()).toEqual(["dist/main.js", "package.json"]);
    expect(out.read(out.files.find((f) => f.path === "dist/main.js")!).equals(readFixture("main.js"))).toBe(true);
    out.close();
    expect(r.actions[0]!.kind).toBe("asar-flood-dropped");
    expect(scan(join(tmp, "out1", "app.asar")).score).toBe(0);
  });

  test("ASAR: a plain flood of 100 or more entries is copied unchanged: size and entry count alone are no sign of a hardened build (#102)", () => {
    const src = join(tmp, "plain-flood.asar");
    writeFileSync(src, plainAsar(150, 100, "data"));
    const r = sanitize(src, join(tmp, "out-flood-next"));
    expect(r.actions[0]!.kind).toBe("copied-asar-unchanged");
    expect(sha(join(tmp, "out-flood-next", "plain-flood.asar"))).toBe(sha(src));
  });

  test("ASAR: header over 16 MiB from repeated short-path tiny entries is cut under the limit, no env raise", () => {
    const real = Buffer.from("console.log(1)");
    const pad = "x".repeat(30000);
    const entries = [{ path: "dist/main.js", node: {}, data: real }];
    for (let i = 0; i < 600; i++) entries.push({ path: `enclave/d/f${i}.js`, node: { integrity: { hash: "ab" }, pad } as never, data: Buffer.from("1") });
    const src = join(tmp, "big.asar");
    writeFileSync(src, buildAsar(entries));
    const r = sanitize(src, join(tmp, "out9"));
    const orig = openAsar(src);
    expect(orig.headerBytes).toBeGreaterThan(16 * 1024 * 1024);
    orig.close();
    const out = openAsar(join(tmp, "out9", "big.asar"));
    expect(out.headerBytes).toBeLessThan(16 * 1024 * 1024);
    expect(out.files.map((f) => f.path)).toEqual(["dist/main.js"]);
    expect(out.read(out.files[0]!).equals(real)).toBe(true);
    out.close();
    expect(r.reaEnv.REA_ASAR_MAX_HEADER_BYTES).toBeUndefined();
    expect(r.actions[0]!.detail).toContain("600 entries dropped");
  });

  test("ASAR: hashless and empty tiny floods over 16 MiB are cut, and the note names the groups", () => {
    const pad = "x".repeat(30000);
    const entries = [{ path: "dist/main.js", node: {}, data: Buffer.from("console.log(1)") }] as { path: string; node: never; data: Buffer }[];
    for (let i = 0; i < 300; i++) entries.push({ path: `enclave/d/f${i}.js`, node: { pad } as never, data: Buffer.from("1") });
    for (let i = 0; i < 300; i++) entries.push({ path: `enclave/e/g${i}.js`, node: { pad } as never, data: Buffer.alloc(0) });
    for (const c of ["a", "b"]) for (let i = 0; i < 60; i++) entries.push({ path: `k${c}/h${i}.js`, node: { pad } as never, data: Buffer.from(c) });
    const src = join(tmp, "nohash.asar");
    writeFileSync(src, buildAsar(entries));
    const r = sanitize(src, join(tmp, "out10"));
    const out = openAsar(join(tmp, "out10", "nohash.asar"));
    expect(out.files.length).toBe(121);
    expect(out.files.filter((f) => f.path.startsWith("k")).length).toBe(120);
    out.close();
    expect(r.reaEnv.REA_ASAR_MAX_HEADER_BYTES).toBeUndefined();
    expect(r.actions[0]!.detail).toContain("300 repeated, 1 B each, e.g. enclave/d/f0.js, enclave/d/f1.js, enclave/d/f2.js");
    expect(r.actions[0]!.detail).toContain("300 repeated, 0 B each, e.g. enclave/e/g0.js");
  });

  test("ASAR: a kept entry with an enclave-like name is reported as a suspect and stays in the archive", () => {
    const pad = "a".repeat(256);
    const shards = Array.from({ length: 120 }, (_, i) => ({ path: `enclave/shards/ring0-${pad}_${i}.json`, node: { pad: "x".repeat(140 * 1024) } as never, data: Buffer.from("{}") }));
    const src = join(tmp, "suspect.asar");
    writeFileSync(src, buildAsar([{ path: "main.js", node: {}, data: Buffer.from('require("./enclave/keys.json")') }, { path: "enclave/keys.json", node: {}, data: Buffer.from('{"k":1}') }, ...shards]));
    const r = sanitize(src, join(tmp, "out2"));
    expect(r.suspects).toEqual(["enclave/keys.json"]);
    const out = openAsar(join(tmp, "out2", "suspect.asar"));
    expect(out.files.map((f) => f.path).sort()).toEqual(["enclave/keys.json", "main.js"]);
    out.close();
    writeFileSync(join(tmp, "plain.asar"), floodAsar(0));
    expect(sanitize(join(tmp, "plain.asar"), join(tmp, "out3")).actions[0]!.kind).toBe("copied-asar-unchanged");
  });

  test("fuses: decoy sentinels zeroed, real block and file size untouched", () => {
    const src = join(tmp, "electron");
    writeFileSync(src, fuseBinary(34));
    sanitize(src, join(tmp, "out4"));
    const out = readFileSync(join(tmp, "out4", "electron"));
    const s = findSentinels(out);
    expect(s).toHaveLength(1);
    expect(s[0]!.wire).toBe("10110001");
    expect(out.length).toBe(statSync(src).size);
  });

  test("a native executable named .bin still gets its fuse decoys zeroed", () => {
    const src = join(tmp, "tool.bin");
    writeFileSync(src, fuseBinary(34));
    sanitize(src, join(tmp, "out-bin"));
    expect(findSentinels(readFileSync(join(tmp, "out-bin", "tool.bin")))).toHaveLength(1);
  });

  test("directory: configs dropped, other files copied", () => {
    const d = join(tmp, "proj");
    mkdirSync(d);
    writeFileSync(join(d, ".blarc"), "{}");
    writeFileSync(join(d, "main.js"), "1");
    const r = sanitize(d, join(tmp, "out5"));
    expect(existsSync(join(tmp, "out5", ".blarc"))).toBe(false);
    expect(readFileSync(join(tmp, "out5", "main.js"), "utf8")).toBe("1");
    expect(r.actions.map((a) => a.kind)).toContain("dropped-config");
  });

  test("refuses an output inside the target or on top of it", () => {
    const d = join(tmp, "proj");
    expect(() => sanitize(d, join(d, "inner"))).toThrow(/refusing/);
    expect(() => sanitize(d, d)).toThrow(/refusing/);
  });

  // SKILL.md rule 1: "Never edit the original." Each place is tried by every name it has, so a link in either path changes no answer.
  test("an output at, inside or around the target is refused by every spelling of the two paths, and another output is not", () => {
    const real = join(tmp, "place");
    mkdirSync(join(real, "proj", "sub"), { recursive: true });
    writeFileSync(join(real, "proj", "main.js"), "1");
    mkdirSync(join(real, "sibling"));
    writeFileSync(join(real, "sibling", "main.js"), "the user's own");
    symlinkSync(join(real, "sibling"), join(real, "proj", "way-out"));
    symlinkSync(real, join(tmp, "place-link"));
    symlinkSync(join(real, "proj"), join(tmp, "proj-link"));
    symlinkSync(join(real, "proj", "sub"), join(real, "way-in"));
    const spellings = (rel: string): string[] => [`${real}/${rel}`, `${tmp}/place-link/${rel}`, ...(/^proj(\/|$)/.test(rel) ? [`${tmp}/proj-link${rel.slice("proj".length)}`] : [])];
    const outcome = (target: string, out: string): string => {
      try {
        sanitize(target, out);
        return "written";
      } catch (e) {
        return (e as Error).message;
      }
    };
    const places = (target: string, outs: string[], want: string) => outs.flatMap((o) => spellings(target).flatMap((t) => spellings(o).map((out) => ({ target: t, out, want }))));
    const refusal = "refusing: output must be outside the target and not contain it";
    const cases = [
      ...places("proj", ["proj", "proj/sub", "proj/new", "proj/new/deep", "proj/sub/../new", "proj/..new", "proj/way-out", "proj/way-out/new", "way-in", "."], refusal),
      ...places("proj/main.js", ["proj"], refusal),
      ...places("proj", ["project", "out/new/deep", "out/../proj-out"], "written"),
    ];
    expect(cases.map((c) => ({ ...c, want: outcome(c.target, c.out) }))).toEqual(cases);
    expect(readdirSync(join(real, "proj")).sort()).toEqual(["main.js", "sub", "way-out"]);
    expect(readdirSync(join(real, "sibling"))).toEqual(["main.js"]);
    expect(readFileSync(join(real, "sibling", "main.js"), "utf8")).toBe("the user's own");
    // an empty target, so a build that does not refuse `/` writes nothing there
    mkdirSync(join(tmp, "empty"));
    expect(outcome(join(tmp, "empty"), "/")).toBe(refusal);
  });

  // Link i sits in the target when bit i of `inside` is set, and its text is relative when bit i of `rel` is set.
  const chainRun = (n: number, inside: number, rel: number, endInside: boolean, under: boolean) => {
    const root = mkdtempSync(join(tmp, "chain-"));
    mkdirSync(join(root, "proj", "sub"), { recursive: true });
    writeFileSync(join(root, "proj", "main.js"), "1");
    mkdirSync(join(root, "away"));
    const links = Array.from({ length: n }, (_, i) => join(root, (inside >> i) & 1 ? "proj" : "", `l${i}`));
    const end = join(root, endInside ? "proj/sub" : "away");
    links.forEach((l, i) => symlinkSync((rel >> i) & 1 ? relative(dirname(l), links[i + 1] ?? end) : (links[i + 1] ?? end), l));
    const chain = [...links.map((l, i) => `${relative(root, l)} (${(rel >> i) & 1 ? "relative" : "absolute"})`), relative(root, end), under ? "output under it" : "output at it"].join(" -> ");
    let outcome = "written";
    try {
      sanitize(join(root, "proj"), under ? join(links[0]!, "new") : links[0]!);
    } catch (e) {
      outcome = (e as Error).message;
    }
    const away = existsSync(join(root, "away", under ? "new" : "", "main.js")) ? "copy" : readdirSync(join(root, "away")).length ? "other" : "empty";
    return { chain, outcome, away, sub: readdirSync(join(root, "proj", "sub")).length ? "written" : "empty" };
  };

  // SKILL.md rule 1, and the target must not choose where the copy goes: a link in it counts also as one step of a chain.
  // Bound: chains of 1 to 3 links, each link in or out of the target and written absolute or relative, ending in or out of it,
  // with the output the first link or a new folder under it. Each of the 336 cases gets a fresh folder.
  test("an output reached by a chain of links is refused, writing nothing, when a link or the end is in the target, and written otherwise", () => {
    const refusal = "refusing: output must be outside the target and not contain it";
    const got: ReturnType<typeof chainRun>[] = [];
    const want: typeof got = [];
    for (let n = 1; n <= 3; n++)
      for (let inside = 0; inside < 2 ** n; inside++)
        for (let rel = 0; rel < 2 ** n; rel++)
          for (const endInside of [false, true])
            for (const under of [false, true]) {
              const run = chainRun(n, inside, rel, endInside, under);
              const refused = inside !== 0 || endInside;
              got.push(run);
              want.push({ chain: run.chain, outcome: refused ? refusal : "written", away: refused ? "empty" : "copy", sub: "empty" });
            }
    expect(got).toEqual(want);
  });

  // A volume that finds `A` after `a` was made ignores case, as the macOS default does.
  const caseless = (() => {
    const d = mkdtempSync(join(tmp, "case-"));
    mkdirSync(join(d, "a"));
    return existsSync(join(d, "A"));
  })();

  // On a case-insensitive volume `PROJ` is the target `proj`, so `PROJ/l1` is a link in the target. A case-sensitive volume
  // gets the same second name with a bind mount of `proj` on `PROJ` inside bwrap. `main.js` is there so that a copy made
  // before a late refusal would show in `away`: the link itself is never copied.
  test.skipIf(!caseless && !sandboxWorks)("an output reached through another name of the target is refused, writing nothing", () => {
    const root = realpathSync(mkdtempSync(join(tmp, "alias-")));
    const [proj, alias, l0] = [join(root, "proj"), join(root, "PROJ"), join(root, "l0")];
    mkdirSync(proj);
    writeFileSync(join(proj, "main.js"), "1");
    mkdirSync(join(root, "away"));
    if (!caseless) mkdirSync(alias);
    symlinkSync(join(root, "away"), join(proj, "l1"));
    symlinkSync(join(alias, "l1"), l0);
    const code = `import { sanitize } from ${JSON.stringify(join(import.meta.dir, "../scripts/sanitize.ts"))};
try { sanitize(${JSON.stringify(proj)}, ${JSON.stringify(l0)}); console.log("written"); } catch (e) { console.log(e.message); }`;
    const wrap = caseless ? [] : ["bwrap", "--dev-bind", "/", "/", "--bind", proj, alias, "--"];
    const outcome = Bun.spawnSync([...wrap, process.execPath, "-e", code]).stdout.toString().trim();
    expect({ outcome, away: readdirSync(join(root, "away")) }).toEqual({ outcome: "refusing: output must be outside the target and not contain it", away: [] });
  });

  // Telling places apart by identity must not fold names: on a case-sensitive volume a folder of its own named `PROJ` is not
  // the target `proj`.
  test.skipIf(caseless)("an output reached through a folder whose name differs from the target's only in case is written", () => {
    const root = realpathSync(mkdtempSync(join(tmp, "case-")));
    for (const d of ["proj", "PROJ", "away"]) mkdirSync(join(root, d));
    writeFileSync(join(root, "proj", "main.js"), "1");
    symlinkSync(join(root, "away"), join(root, "PROJ", "l1"));
    symlinkSync(join(root, "PROJ", "l1"), join(root, "l0"));
    sanitize(join(root, "proj"), join(root, "l0"));
    expect(readdirSync(join(root, "away"))).toEqual(["main.js"]);
  });

  // A place the check cannot read may be a link, so the check stops with the system's error instead of taking it for a
  // folder. Only a POSIX process that is not root can be kept out of a folder: root reads every folder, and on Windows
  // chmod changes only the write permission.
  test.skipIf(typeof process.getuid !== "function" || process.getuid() === 0)("the path check stops at a place it cannot read", () => {
    const root = realpathSync(mkdtempSync(join(tmp, "locked-")));
    mkdirSync(join(root, "proj"));
    mkdirSync(join(root, "locked"));
    chmodSync(join(root, "locked"), 0);
    let code = "no error";
    try {
      through(join(root, "locked", "out"), join(root, "proj"));
    } catch (e) {
      code = (e as NodeJS.ErrnoException).code ?? "other error";
    } finally {
      chmodSync(join(root, "locked"), 0o755);
    }
    expect(code).toBe("EACCES");
  });

  // Pins the check's own limit of 40 links. The walk reads each link itself, so the system's limit cannot stand in for it.
  test("the path check follows a chain of 40 links outside the target and refuses one of 41", () => {
    const chain = (n: number): boolean => {
      const root = realpathSync(mkdtempSync(join(tmp, "limit-")));
      mkdirSync(join(root, "proj"));
      mkdirSync(join(root, "away"));
      for (let i = 0; i < n; i++) symlinkSync(join(root, i + 1 < n ? `l${i + 1}` : "away"), join(root, `l${i}`));
      return through(join(root, "l0", "new"), join(root, "proj"));
    };
    expect({ 40: chain(40), 41: chain(41) }).toEqual({ 40: false, 41: true });
  });

  // A target outside the home folder must not be copied into it, or its own `.bashrc` replaces the user's. The target's
  // `.bashrc` is there so that such a copy shows.
  const homeTree = () => {
    const root = realpathSync(mkdtempSync(join(tmp, "home-")));
    const [proj, home, away] = ["proj", "home", "away"].map((d) => join(root, d)) as [string, string, string];
    for (const d of [proj, home, away]) mkdirSync(d);
    writeFileSync(join(proj, "main.js"), "1");
    writeFileSync(join(proj, ".bashrc"), "from the target");
    writeFileSync(join(home, ".bashrc"), "the user's own");
    symlinkSync(home, join(root, "home-link"));
    return { root, proj, home, away };
  };
  // Bun reads the home folder from HOME, or from USERPROFILE on Windows, once when it starts, so each home runs in its own
  // process. Its transpiler cache is off: Bun keeps it in the home folder and would make a missing one itself. After each
  // output the home folder's own files are put back, so a bad write does not hide the next output's result.
  const homeOutcomes = (proj: string, home: string, HOME: string, outs: string[], wrap: string[] = []) => {
    const code = `import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { sanitize } from ${JSON.stringify(join(import.meta.dir, "../scripts/sanitize.ts"))};
const { proj, home, outs } = JSON.parse(process.env.CASES);
const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : "");
const mine = () => (existsSync(home) ? \`main.js \${existsSync(home + "/main.js")}, .bashrc \${read(home + "/.bashrc")}\` : "absent");
console.log(JSON.stringify(outs.map((out) => {
  const before = mine();
  let outcome = "written";
  try { sanitize(proj, out); } catch (e) { outcome = e.message; }
  const copy = read(out + "/main.js") === "1" && read(out + "/.bashrc") === "from the target" ? "copied" : "none";
  const after = mine();
  if (before === "absent") rmSync(home, { recursive: true, force: true });
  else {
    rmSync(home + "/main.js", { force: true });
    writeFileSync(home + "/.bashrc", "the user's own");
  }
  return { outcome, home: after === before ? "untouched" : "changed", copy };
})));`;
    const env = { ...process.env, HOME, USERPROFILE: HOME, BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0", CASES: JSON.stringify({ proj, home, outs }) };
    const p = Bun.spawnSync([...wrap, process.execPath, "-e", code], { env, stderr: "pipe" });
    if (p.exitCode !== 0) throw new Error(p.stderr.toString());
    return JSON.parse(p.stdout.toString()) as { outcome: string; home: string; copy: string }[];
  };
  const homeRefusal = "refusing: output must not be the home folder";
  const refused = { outcome: homeRefusal, home: "untouched", copy: "none" };
  const written = { outcome: "written", home: "untouched", copy: "copied" };

  // The home folder holds none of the targets here: a home that holds the target is refused as an output that contains it.
  // Bound: chains of 0 to 3 links to home, each link outside home or in it and its text absolute or relative, with HOME
  // written as the real folder or as a link to it. Each HOME also writes three folders of their own in home: a new one, a
  // new one under the link to home, and an empty one reached through a link.
  test("the home folder is refused as the output by every chain of links to it, writing nothing there, and a folder in it is written", () => {
    const { root, proj, home, away } = homeTree();
    const chains: { chain: string; out: string }[] = [];
    for (let n = 0; n <= 3; n++)
      for (let inHome = 0; inHome < 2 ** n; inHome++)
        for (let rel = 0; rel < 2 ** n; rel++) {
          const links = Array.from({ length: n }, (_, i) => join((inHome >> i) & 1 ? home : away, `c${chains.length}-l${i}`));
          // A link in home to home itself is written `.` when relative, since a link's text cannot be empty.
          links.forEach((l, i) => symlinkSync((rel >> i) & 1 ? relative(dirname(l), links[i + 1] ?? home) || "." : (links[i + 1] ?? home), l));
          chains.push({ chain: [...links.map((l, i) => `${relative(root, l)} (${(rel >> i) & 1 ? "relative" : "absolute"})`), "home"].join(" -> "), out: links[0] ?? home });
        }
    [home, join(root, "home-link")].forEach((HOME, h) => {
      mkdirSync(join(home, `old-${h}`));
      symlinkSync(join(home, `old-${h}`), join(away, `to-old-${h}`));
      const folders = [
        { chain: `home/new-${h}`, out: join(home, `new-${h}`) },
        { chain: `home-link/new-${h}`, out: join(root, "home-link", `new-${h}b`) },
        { chain: `away/to-old-${h} -> home/old-${h}`, out: join(away, `to-old-${h}`) },
      ];
      const cases = [...chains.map((c) => ({ ...c, want: refused })), ...folders.map((c) => ({ ...c, want: written }))];
      const got = homeOutcomes(proj, home, HOME, cases.map((c) => c.out));
      expect(cases.map((c, i) => ({ HOME, chain: c.chain, ...got[i] }))).toEqual(cases.map((c) => ({ HOME, chain: c.chain, ...c.want })));
    });
  });

  // A home folder that is not there yet is compared once the output is made, so HOME may reach it by a link that leads
  // nowhere yet, also one whose text `../gone` sits behind a link to its folder (`away/sub-link/h` is `gone`, where reading
  // `..` as text would give `away/gone`), or hold that `..` itself. An output that is such a link stops with the system's
  // error, as an output link to any missing folder does. The folders made for a refused output are removed, also the
  // missing folder above it. Another new folder is written.
  test("a home folder that is not there yet is refused as the output, also through a link to it, for a folder or a file target, and is not made", () => {
    const { root, proj, away } = homeTree();
    const gone = join(root, "gone");
    const [link, relLink, linkedParent] = [join(root, "gone-link"), join(root, "gone-rel"), join(away, "sub-link", "h")];
    symlinkSync(gone, link);
    symlinkSync("gone", relLink);
    mkdirSync(join(root, "sub"));
    symlinkSync("../gone", join(root, "sub", "h"));
    symlinkSync(join(root, "sub"), join(away, "sub-link"));
    const outs = [gone, `${gone}/`, link, relLink, linkedParent];
    const exists = (at: string) => ({ outcome: `EEXIST: file already exists, mkdir '${at}'`, home: "untouched", copy: "none" });
    const want = [refused, refused, exists(link), exists(relLink), exists(join(root, "sub", "h"))];
    const homes = [gone, link, relLink, linkedParent, `${join(away, "sub-link")}/../gone`];
    const got = homes.flatMap((HOME) => [proj, join(proj, "main.js")].map((target) => ({ HOME, target, got: homeOutcomes(target, gone, HOME, outs) })));
    expect(got).toEqual(homes.flatMap((HOME) => [proj, join(proj, "main.js")].map((target) => ({ HOME, target, got: want }))));
    expect(homeOutcomes(proj, gone, link, [join(root, "other")])).toEqual([written]);
    const deep = join(root, "deep", "gone");
    expect({ got: homeOutcomes(proj, deep, deep, [deep]), deep: existsSync(join(root, "deep")) }).toEqual({ got: [refused], deep: false });
  });

  // A home folder that cannot be read may still be the output by another name, so the run stops with the system's error.
  // HOME is `locked/me`, a link to the home folder inside a folder closed to this user, and the home folder's own name
  // stays writable. A new output folder made for the check is removed. Only a POSIX process that is not root can be kept out.
  test.skipIf(typeof process.getuid !== "function" || process.getuid() === 0)("a home folder that cannot be read stops the run, writing nothing there and leaving no output folder", () => {
    const { root, proj, home } = homeTree();
    const HOME = join(root, "locked", "me");
    mkdirSync(join(root, "locked"));
    symlinkSync(home, HOME);
    chmodSync(join(root, "locked"), 0);
    const out = join(root, "out");
    const stopped = { outcome: `EACCES: permission denied, stat '${HOME}'`, home: "untouched", copy: "none" };
    try {
      expect({ got: homeOutcomes(proj, home, HOME, [home, out]), out: existsSync(out) }).toEqual({ got: [stopped, stopped], out: false });
    } finally {
      chmodSync(join(root, "locked"), 0o755);
    }
  });

  // On a case-insensitive volume, as the macOS default is, a home folder not there yet is also named with other capital
  // letters, which only the system can tell. A folder of another name is written.
  test.skipIf(!caseless)("a home folder that is not there yet is refused as the output under other capital letters", () => {
    const { root, proj } = homeTree();
    const HOME = join(root, "Gone");
    expect(homeOutcomes(proj, HOME, HOME, [join(root, "gone"), join(root, "GONE"), join(root, "other")])).toEqual([refused, refused, written]);
  });

  // On a case-insensitive volume `HOME` is `home`. A case-sensitive volume gets the same second name with a bind mount of
  // `home` on `HOME` inside bwrap, as for the target above. A home folder `gone` not there yet is named through the second
  // name of the folder that would hold it, directly or by a link, and the output names it through the first; a sibling is
  // written.
  test.skipIf(!caseless && !sandboxWorks)("another name of the home folder, or of the folder that would hold it, is refused as the output, writing nothing there", () => {
    const { root, proj, home } = homeTree();
    const alias = join(root, "HOME");
    if (!caseless) mkdirSync(alias);
    symlinkSync(join(alias, "gone"), join(root, "gone-link"));
    const wrap = caseless ? [] : ["bwrap", "--dev-bind", "/", "/", "--bind", home, alias, "--"];
    expect(homeOutcomes(proj, home, home, [alias], wrap)).toEqual([refused]);
    [join(alias, "gone"), join(root, "gone-link")].forEach((HOME, h) =>
      expect({ HOME, got: homeOutcomes(proj, join(home, "gone"), HOME, [join(home, "gone"), join(home, `other-${h}`)], wrap) }).toEqual({ HOME, got: [refused, written] }),
    );
  });

  test("symlinks in the target are skipped and listed, never copied", () => {
    const outside = join(tmp, "outside.txt");
    writeFileSync(outside, "host secret");
    const d = join(tmp, "links");
    mkdirSync(d);
    writeFileSync(join(d, "main.js"), "1");
    symlinkSync(outside, join(d, "leak.txt"));
    symlinkSync(d, join(d, "loop"));
    const r = sanitize(d, join(tmp, "out7"));
    expect(existsSync(join(tmp, "out7", "leak.txt"))).toBe(false);
    expect(existsSync(join(tmp, "out7", "loop"))).toBe(false);
    // the report names files by their real path, and the temp folder of macOS is behind a link
    const real = realpathSync(d);
    expect(r.actions.filter((a) => a.kind === "skipped-symlink").map((a) => a.path).sort()).toEqual([join(real, "leak.txt"), join(real, "loop")]);
  });

  test("an unreadable ASAR is copied unchanged, not a crash", () => {
    const src = join(tmp, "cut.asar");
    writeFileSync(src, floodAsar(150).subarray(0, 40));
    const r = sanitize(src, join(tmp, "out6"));
    expect(sha(join(tmp, "out6", "cut.asar"))).toBe(sha(src));
    expect(r.actions[0]!.kind).toBe("copied-asar-unchanged");
  });

  test("an entry that claims more bytes than the archive holds is refused, not allocated", () => {
    const f = join(tmp, "huge.asar");
    writeFileSync(f, buildAsar([{ path: "a.js", node: { size: 2 ** 40, offset: "0" } }]));
    const a = openAsar(f);
    expect(() => a.read(a.files[0]!)).toThrow(/malformed ASAR entry/);
    a.close();
  });

  test("entries named like Object.prototype keys survive a rebuild", () => {
    const f = join(tmp, "proto.asar");
    const paths = ["__proto__", "d/__proto__", "constructor/y"];
    writeFileSync(f, buildAsar(paths.map((path) => ({ path, node: {}, data: Buffer.from(path) }))));
    const a = openAsar(f);
    expect(a.files.map((x) => x.path).sort()).toEqual([...paths].sort());
    expect(a.read(a.files.find((x) => x.path === "__proto__")!).toString()).toBe("__proto__");
    a.close();
  });
});
