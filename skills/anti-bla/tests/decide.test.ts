import { afterAll, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildAsar } from "../scripts/lib/asar.ts";
import { edges, noteLimit, type Limit } from "../scripts/decide.ts";
import { run } from "../scripts/run.ts";
import { scan } from "../scripts/scan.ts";
import { FIXTURES, SIDECAR_SEALED_ENTRY, plainAsar, readFixture } from "./fixtures/make.ts";

const sandboxWorks = !!Bun.which("bwrap") && Bun.spawnSync(["bwrap", "--ro-bind", "/", "/", "true"]).exitCode === 0;
const tmp = mkdtempSync(join(tmpdir(), "antibla-decide-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

// The false REA prints one real record of REA 6.10.1 (the fixtures of rea-record.test.ts), then exits with `code`.
const reaPrinting = (name: string, code = 0): string => `cat ${join(FIXTURES, "rea-record", name)}; exit ${code}`;
const LIMITED = reaPrinting("limited.json");
const REFUSAL = { limitHit: true, kind: "refusal", admission: "asar-header", setting: "asar.max_header_bytes", effectiveValue: 16777216, requiredValue: 17769592 } as const;

/** A folder with `files` and a package.json that names the entry. */
function app(name: string, files: Record<string, string>, main: string): string {
  const dir = join(tmp, name);
  mkdirSync(dir, { recursive: true });
  for (const [file, text] of Object.entries(files)) writeFileSync(join(dir, file), text);
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name, main }));
  return dir;
}
const plain = (name: string): string => app(name, { "main.js": readFixture("main.js").toString() }, "main.js");

describe("decide", () => {
  test("key 1 off: clear. REA ran one time on the original, and there is no clean copy", () => {
    const dir = plain("clear-app");
    const work = join(tmp, "w-clear");
    const seen = join(tmp, "w-clear-seen");
    const r = run(dir, { work, rea: `echo {target} >> ${seen}; ${reaPrinting("plain.json")}` });
    expect(r.verdict).toBe("clear");
    expect(r.attempts.map((a) => a.copy)).toEqual([dir]);
    expect(r.prepared).toBe(dir);
    expect(readFileSync(seen, "utf8").trim().split("\n")).toEqual([dir]);
    expect(r.decision).toBeUndefined();
    expect(existsSync(join(work, "a-clean"))).toBe(false);
  });

  test("key 1 on, a refusal: limited-real names the setting and the variable that REA names for it (JSON and toon)", () => {
    for (const form of ["refusal.json", "refusal.toon"]) {
      const dir = plain(`refusal-app-${form}`);
      const work = join(tmp, `w-refusal-${form}`);
      const r = run(dir, { work, rea: reaPrinting(form, 1) });
      expect(r.verdict).toBe("limited-real");
      expect(r.attempts.map((a) => a.copy)).toEqual([dir]);
      expect(r.decision?.limit).toEqual({ record: REFUSAL, env: { name: "REA_ASAR_MAX_HEADER_BYTES", value: 17769592 } });
      expect(r.notes.join("\n")).toContain("set REA_ASAR_MAX_HEADER_BYTES=17769592");
      expect(existsSync(join(work, "a-clean"))).toBe(false);
    }
  });

  test("a build with scan score 0 and a record that says limited is limited-real, never clear", () => {
    const dir = plain("score0-app");
    expect(scan(dir).score).toBe(0);
    const r = run(dir, { work: join(tmp, "w-score0"), rea: LIMITED });
    expect(r.verdict).toBe("limited-real");
    expect(r.attempts).toHaveLength(1);
    expect(r.decision?.limit).toMatchObject({ record: { kind: "coverage", status: "limited", limits: ["alias-selections", "primitive-bytes", "primitive-candidates"] } });
    const notes = r.notes.join("\n");
    expect(notes).toContain("status limited");
    for (const field of ["alias_selections", "primitive_bytes", "primitive_candidates"]) expect(notes).toContain(`semantic_precision.${field}`);
  });

  test("each limit kind of REA 6.10.1 names its setting; an unknown kind says that REA names none (#56)", () => {
    const fields = { "primitive-candidates": ["primitive_candidates", 256], "primitive-bytes": ["primitive_bytes", 1048576], "expression-depth": ["expression_depth", 256], "getter-expansion": ["getter_expansions", 512], "alias-selections": ["alias_selections", 512] } as const;
    for (const [kind, [field, dflt]] of Object.entries(fields)) {
      const notes: string[] = [];
      noteLimit({ record: { limitHit: true, kind: "coverage", status: "limited", limits: [kind] } }, notes);
      expect(notes.join("\n")).toContain(`${kind}: raise the budget semantic_precision.${field} (default ${dflt};`);
    }
    const unknown: string[] = [];
    noteLimit({ record: { limitHit: true, kind: "coverage", status: "limited", limits: ["wrapper-visits"] } }, unknown, "clean copy");
    expect(unknown.join("\n")).toContain("REA is still limited on the clean copy");
    expect(unknown.join("\n")).toContain("wrapper-visits: REA 6.10.1 names no setting for this limit kind (known kinds: primitive-candidates,");
    const capacity: string[] = [];
    noteLimit({ capacityError: true } satisfies Limit, capacity);
    expect(capacity.join("\n")).toContain("names no setting");
  });

  test("a plain ASAR over REA's header limit with nothing to drop: limited-real, no clean copy, the notes name the setting, the header and the limit (#51)", () => {
    const asar = join(tmp, "plain-big.asar");
    writeFileSync(asar, plainAsar(3000, 100, "node_modules"));
    const header = readFileSync(asar).readUInt32LE(12);
    const work = join(tmp, "w-plain-big");
    const r = run(asar, { work, rea: reaPrinting("refusal.json", 1) });
    expect(r.verdict).toBe("limited-real");
    expect(r.prepared).toBe(asar);
    expect(r.attempts).toHaveLength(1);
    expect(existsSync(join(work, "a-clean"))).toBe(false);
    const notes = r.notes.join("\n");
    expect(notes).toContain(`the ASAR header is ${header} B and REA admits 16777216 B`);
    expect(notes).toContain(`Set REA_ASAR_MAX_HEADER_BYTES to at least ${header}`);
    expect(notes).toContain("no clean copy is made");
  });

  test("a plain ASAR with 100,000 files under data/ and a header over REA's limit: size and entry count alone make no clean copy, so each limit kind gives limited-real (#102)", () => {
    const asar = join(tmp, "plain-flood.asar");
    writeFileSync(asar, plainAsar(100000, 100, "data"));
    const header = readFileSync(asar).readUInt32LE(12);
    expect(header).toBeGreaterThan(16777216);
    expect(scan(asar).findings.find((f) => f.id === "asar_header_flood")?.count).toBe(100000);
    for (const [kind, rea] of [["refusal", reaPrinting("refusal.json", 1)], ["coverage", LIMITED]] as const) {
      const work = join(tmp, `w-plain-flood-${kind}`);
      const r = run(asar, { work, rea });
      expect(r.verdict).toBe("limited-real");
      expect(r.attempts).toHaveLength(1);
      expect(r.prepared).toBe(asar);
      expect(existsSync(join(work, "a-clean"))).toBe(false);
      const notes = r.notes.join("\n");
      expect(notes).toContain("The flood rule finds 100000 entries to drop, but no entry has a decoy name or a shield tag, so size and entry count alone are no sign of a hardened build, and no clean copy is made.");
      if (kind === "refusal") {
        expect(notes).toContain(`the ASAR header is ${header} B and REA admits 16777216 B. The flood rule`);
        expect(notes).toContain(`Set REA_ASAR_MAX_HEADER_BYTES to at least ${header} (REA 6.10.1 accepts up to 268435456) to read the original.`);
      } else expect(notes).toContain("and no clean copy is made. REA reads the original.");
    }
  });

  test("the stdout of REA goes to a file in the work folder, and the report keeps only its tail", () => {
    const work = join(tmp, "w-spool");
    const a = run(plain("spool-app"), { work, rea: `head -c 100000 /dev/zero | tr '\\0' 'x'; echo END` }).attempts[0]!;
    expect(a.spool).toBe(join(work, "rea-1.stdout"));
    expect(statSync(a.spool).size).toBe(100004);
    expect(a.output).toContain("END");
    expect(a.output.length).toBeLessThan(4200);
  });

  test("edges reads the first 64 KB and the last 4 KB of a file", () => {
    const f = join(tmp, "edges.txt");
    writeFileSync(f, `${"a".repeat(70000)}END`);
    expect(edges(f)).toEqual({ head: "a".repeat(65536), tail: `${"a".repeat(4093)}END` });
    expect(edges(join(tmp, "no-such-file"))).toEqual({ head: "", tail: "" });
  });
});

describe.skipIf(!sandboxWorks)("key 2", () => {
  test("hardened: the proof numbers, runs that stay equal, and REA reads the copy on its second run", () => {
    const dir = app("bla-app", { "main.js": readFixture("main.bla.js").toString() }, "main.js");
    const work = join(tmp, "w-hardened");
    const seen = join(tmp, "w-hardened-seen");
    const r = run(dir, { work, rea: `echo {target} >> ${seen}; ${LIMITED}`, scanGate: false });
    expect(r.verdict).toBe("hardened");
    expect(readFileSync(seen, "utf8").trim().split("\n")).toEqual([dir, join(work, "a-clean")]);
    expect(r.prepared).toBe(join(work, "a-clean"));
    const pkg = statSync(join(dir, "package.json")).size;
    expect(r.decision?.proof).toEqual({
      files: [2, 2],
      bytes: [137125 + pkg, 1686 + pkg],
      fold: { tests: 43, branches: 10, declarations: 137 },
      changed: [{ file: "main.js", before: 137125, after: 1686 }],
      runs: "equal",
    });
    expect(r.attempts.map((a) => a.exitCode)).toEqual([0, 0]);
    expect(scan(join(work, "a-clean")).score).toBeLessThan(scan(dir).score);
    // the fake REA answers `limited` on the copy too: each limit that stays is named with its setting (#56)
    expect(r.notes.join("\n")).toMatch(/REA is still limited on the clean copy[^\n]*\n[^\n]*semantic_precision\./);
  });

  test("hardened inside an ASAR: the proof lists the folded JS entry", () => {
    const asar = join(tmp, "bla-app.asar");
    const main = readFixture("main.bla.js");
    writeFileSync(asar, buildAsar([
      { path: "package.json", node: {}, data: Buffer.from('{"name":"bla-app","main":"main.js"}') },
      { path: "main.js", node: {}, data: main },
    ]));
    const r = run(asar, { work: join(tmp, "w-asar-hardened"), rea: LIMITED, scanGate: false });
    expect(r.verdict).toBe("hardened");
    expect(r.decision?.proof?.changed).toEqual([{ file: "main.js", before: main.length, after: undefined }]);
    expect(r.decision?.proof?.runs).toBe("equal");
  });

  test("sealed: one added newline in a copy breaks the program, so nothing is folded and REA ran one time", () => {
    // a stand-in for a `--self-seal` build (plan probe P6): the entry hashes its own bytes and throws when they change
    const body = (digest: string): string => `const fs = require("node:fs");
const crypto = require("node:crypto");
const expected = "${digest}";
const canon = fs.readFileSync(__filename, "utf8").replace(expected, "${"0".repeat(64)}");
if (crypto.createHash("sha256").update(canon).digest("hex") !== expected) throw new Error("integrity check failed");
console.log("sealed-ok");
`;
    const dir = app("sealed-app", { "main.js": body(createHash("sha256").update(body("0".repeat(64))).digest("hex")) }, "main.js");
    const work = join(tmp, "w-sealed");
    const seen = join(tmp, "w-sealed-seen");
    const r = run(dir, { work, rea: `echo x >> ${seen}; ${LIMITED}` });
    expect(r.verdict).toBe("sealed");
    expect(readFileSync(seen, "utf8").trim().split("\n")).toHaveLength(1);
    expect(r.prepared).toBe(dir);
    expect(r.notes.join("\n")).toContain("one added newline");
    expect(r.notes.join("\n")).not.toContain("sidecar seal");
    expect(existsSync(join(work, "a-clean"))).toBe(false);
  });

  test("self-sealed by its text, as BLA 3.6.1 leaves its dead check functions: the copy runs with the same output, so the verdict is hardened (#103)", () => {
    const sealed = "const S = 4 | (1 === 1 ? 1 : 0);\nif (S & 1) { console.log('x'); }\nif (new Error('integrity check failed').message.length < 0) throw 1;\n";
    const dir = app("seal-text-app", { "a.js": `${sealed}require('./b.js');\n`, "b.js": sealed }, "a.js");
    const work = join(tmp, "w-selfseal");
    const r = run(dir, { work, rea: LIMITED });
    expect(r.verdict).toBe("hardened");
    expect(r.decision?.readView).toBeUndefined();
    expect(r.decision?.proof?.runs).toBe("equal");
    expect(r.notes.join("\n")).not.toContain("read view");
    expect(r.prepared).toBe(join(work, "a-clean"));
    // the text of the seal check stays in the copy: it is dead code, and the run shows that it changes nothing
    const b = readFileSync(join(r.prepared, "b.js"), "utf8");
    expect(b).toContain("integrity check failed");
    expect(b).not.toContain("S & 1");
  });

  test("a sidecar seal by its text, with no check that stops the copy: the copy runs with the same output, so the verdict is hardened", () => {
    const dir = app("sidecar-seal-app", { "main.js": SIDECAR_SEALED_ENTRY, "model.wasm": "sidecar" }, "main.js");
    const r = run(dir, { work: join(tmp, "w-sidecar-seal"), rea: LIMITED });
    expect(r.verdict).toBe("hardened");
    expect(r.decision?.readView).toBeUndefined();
    expect(r.decision?.proof?.runs).toBe("equal");
    expect(r.prepared).toBe(join(tmp, "w-sidecar-seal", "a-clean"));
    expect(readFileSync(join(r.prepared, "main.js"), "utf8")).not.toContain("S & 1");
  });

  test("sealed by the newline probe and the sidecar seal: a check in a shape the cut does not reach, over a sibling that the cleaning changes, keeps the verdict sealed. The reason keeps its first sentence and also names the seal", () => {
    // a stand-in for a `--sidecar-entangle` entry that hashes a JS sibling (the BLA 3.6.1 sample hashes `model.js`): one added newline breaks it
    const sibling = "const S = 4 | (1 === 1 ? 1 : 0);\nif (S & 1) { module.exports = 1; }\n";
    const entry = `const fs = require("node:fs");
const crypto = require("node:crypto");
const tag = "scn1-602abb445a73216c8044bcdc78f3854b";
if (crypto.createHash("sha256").update(fs.readFileSync(__dirname + "/b.js")).digest("hex") !== "${createHash("sha256").update(sibling).digest("hex")}") throw new Error("integrity binding mismatch");
const S = 4 | (1 === 1 ? 1 : 0);
if (S & 1) { console.log('x'); }
`;
    const work = join(tmp, "w-sidecar-hash");
    const r = run(app("sidecar-hash-app", { "a.js": entry, "b.js": sibling }, "a.js"), { work, rea: LIMITED });
    expect(r.verdict).toBe("sealed");
    expect(r.attempts).toHaveLength(1);
    expect(r.prepared).toBe(join(work, "a-clean"));
    expect(r.decision?.readView).toBe(true);
    // the fold note also says "sidecar seal", so read the reason line of decide itself
    const reason = r.notes.find((n) => n.startsWith("sealed:")) ?? "";
    expect(reason).toContain("one added newline");
    expect(reason).toContain("The program checks its own bytes.");
    expect(reason).toContain("sidecar seal");
    expect(reason).toContain("The clean copy with the seal checks cut does not behave like the original (it exited with 1).");
  });

  /** A hand-written sealed build of two files: `main.js` hashes `lib.js` and throws when it changed, and the cleaning changes `lib.js` (one seed predicate). */
  const sealedPair = (name: string, seal: (digest: string) => string, libSeal = ""): string => {
    const lib = `${libSeal}const S = 4 | (1 === 1 ? 1 : 0);\nif (S & 1) { exports.v = 41; }\nexports.w = 1;\n`;
    const head = 'const fs = require("node:fs");\nconst crypto = require("node:crypto");\n';
    const main = `${head}${seal(createHash("sha256").update(lib).digest("hex"))}console.log(JSON.stringify([require("./lib.js").v, require("./lib.js").w]));\n`;
    return app(name, { "main.js": main, "lib.js": lib, "data.txt": "data" }, "main.js");
  };
  const sameOutput = (a: string, b: string): void => {
    const out = (d: string) => Bun.spawnSync(["node", "main.js"], { cwd: d });
    expect(out(b).stdout.toString()).toBe(out(a).stdout.toString());
    expect(out(a).stdout.toString().trim()).toBe("[41,1]");
  };

  test("sealed, sidecar shape: the seal check is cut, the copy runs with the same output, and the verdict is hardened", () => {
    const dir = sealedPair("seal-cut-sidecar", (digest) => `(function () {
  const h = crypto.createHash("sha256").update(fs.readFileSync(__dirname + "/lib.js")).digest("hex");
  if (h !== "${digest}") throw new Error("integrity binding mismatch");
})();
`);
    const work = join(tmp, "w-seal-cut-sidecar");
    const r = run(dir, { work, rea: LIMITED });
    expect(r.verdict).toBe("hardened");
    expect(r.decision?.readView).toBeFalsy();
    expect(r.decision?.proof?.runs).toBe("equal");
    expect(r.notes.join("\n")).toContain("seal checks");
    const clean = readFileSync(join(r.prepared, "main.js"), "utf8");
    expect(clean).not.toContain("integrity binding mismatch");
    expect(readFileSync(join(r.prepared, "lib.js"), "utf8")).not.toContain("S & 1");
    sameOutput(dir, r.prepared);
  });

  test("sealed, self-seal shape: the digest call and its check function are cut, and the copy runs with the same output", () => {
    // BLA's self-seal marks two or more files: each has a check function and a digest call, here over the other file or a data file
    const check = (file: string, digest: string): string => `function measureIntegrityOne() {
  const h = require("node:crypto").createHash("sha256").update(require("node:fs").readFileSync(__dirname + "/${file}")).digest("hex");
  if (h !== "${digest}") throw new Error("integrity check failed");
  return parseInt(h.slice(0, 8), 16) >>> 0;
}
var sealDigest = (measureIntegrityOne() ^ 0) >>> 0;
`;
    const dir = sealedPair("seal-cut-self", (digest) => check("lib.js", digest), check("data.txt", createHash("sha256").update("data").digest("hex")));
    const work = join(tmp, "w-seal-cut-self");
    const r = run(dir, { work, rea: LIMITED });
    expect(r.verdict).toBe("hardened");
    expect(r.decision?.readView).toBeFalsy();
    expect(readFileSync(join(r.prepared, "main.js"), "utf8")).not.toContain("integrity check failed");
    sameOutput(dir, r.prepared);
  });

  test("sealed: a self-seal check in a shape the cut does not reach stays in the copy, the copy does not run, and the verdict is sealed with a read view", () => {
    // an `if` that hashes a sibling and throws: `lib/seal.ts` cuts a digest declaration and a top-level check call only
    const live = (digest: string): string => `if (crypto.createHash("sha256").update(fs.readFileSync(__dirname + "/lib.js")).digest("hex") !== "${digest}") throw new Error("integrity check failed");\n`;
    const work = join(tmp, "w-seal-left");
    const r = run(sealedPair("seal-left", live, "if (new Error('integrity check failed').message.length < 0) throw 1;\n"), { work, rea: LIMITED });
    expect(r.verdict).toBe("sealed");
    expect(r.attempts).toHaveLength(1);
    expect(r.prepared).toBe(join(work, "a-clean"));
    expect(r.decision?.readView).toBe(true);
    const reason = r.notes.find((n) => n.startsWith("sealed:")) ?? "";
    expect(reason).toContain("The program checks its own bytes.");
    expect(reason).toContain("The clean copy with the seal checks cut does not behave like the original (it exited with 1).");
    expect(readFileSync(join(r.prepared, "lib.js"), "utf8")).not.toContain("S & 1");
  });

  test("key 2 off: node runs no JS entry of the target, or the original does not run in the sandbox", () => {
    const py = app("py-app", { "main.py": "print(1)\n" }, "main.py");
    const a = run(py, { work: join(tmp, "w-py"), rea: LIMITED });
    expect(a.verdict).toBe("limited-real");
    expect(a.notes.join("\n")).toContain("node runs no JS entry");
    const crash = app("crash-app", { "main.js": "throw new Error('boom');\n" }, "main.js");
    const b = run(crash, { work: join(tmp, "w-crash"), rea: LIMITED });
    expect(b.verdict).toBe("limited-real");
    expect(b.notes.join("\n")).toContain("the original does not run in the sandbox (it exited with 1)");
  });

  test("--coverage: decoy suspects leave the copy, the runs stay equal, and REA reads the quarantined copy", () => {
    const dir = app("decoy-app", { "main.js": "function shadow() { return 'ENCLAVE-ATTESTATION-GUARD'; }\nvoid shadow;\nfunction work() { return 1; }\nwork();\n" }, "main.js");
    const work = join(tmp, "w-coverage");
    const r = run(dir, { work, rea: LIMITED, coverage: true });
    expect(r.verdict).toBe("hardened");
    expect(r.attempts.map((a) => a.copy)).toEqual([dir, join(work, "a-quarantine")]);
    expect(readFileSync(join(r.prepared, "main.js"), "utf8")).not.toContain("shadow");
  });
});
