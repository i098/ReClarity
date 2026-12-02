// Key 1 of the smart trigger: the limit record that REA writes itself, read by path. A text search cannot
// find it, because the strings of the target sit in the same output. REA writes two forms: `--json` and toon text.
import { closeSync, openSync, readSync } from "node:fs";

/** What REA writes about a limit. `coverage`: REA exited 0 and did not examine each source in full; `status` is
 * the first one in the document and `limits` has every name of `semantic_resource_limits`, in order and once each.
 * REA 7.0.0 by default writes a compact summary instead of the complete Evidence (CLI: under `summary`, MCP: at the root);
 * there the counts of `static_sources.examination` give the status and `application.limits` the names
 * (`javascript_semantic_alias_selections` is `alias-selections`). `refusal`: REA exited 1 before it analyzed; `requiredValue` is the value that its `setting` needs. */
export type ReaRecord =
  | { limitHit: false }
  | { limitHit: true; kind: "coverage"; status: "limited" | "not-examined"; limits: string[] }
  | { limitHit: true; kind: "refusal"; admission: string; setting: string; effectiveValue: number; requiredValue: number };

const NONE: ReaRecord = { limitHit: false };
const CHUNK = 1 << 20;
const MAX_VALUE = 1 << 20;
const UNREADABLE = new Error("not REA output");

/** The paths of the record. `item` is the node of the `*` branch, which is any array element. */
type Trie = { kids: Record<string, Trie>; item?: Trie; hit?: string };
const ROOT: Trie = { kids: {} };
const EXAMINATION = "normalized_result.graph.nodes.*.observations.*.properties.analysis_coverage.examination";
const SUMMARY = "normalized_result.summary.coverage";
const SEMANTIC = "javascript_semantic_";
const WANTED = {
  status: `${EXAMINATION}.status`,
  limits: `${EXAMINATION}.semantic_resource_limits`,
  limited: `${SUMMARY}.static_sources.examination.limited`,
  notExamined: `${SUMMARY}.static_sources.examination.not-examined`,
  summaryLimits: `${SUMMARY}.application.limits.*.name`,
  code: "code",
  truncated: "details.truncated",
  admission: "details.admission",
  setting: "details.limit.setting",
  effectiveValue: "details.limit.effective_value",
  requiredValue: "details.limit.required_value",
};
for (const [hit, path] of Object.entries(WANTED))
  for (const p of path.startsWith(SUMMARY) ? [path, `summary.${path}`] : [path]) {
    let t = ROOT;
    for (const seg of p.split(".")) t = seg === "*" ? (t.item ??= { kids: {} }) : (t.kids[seg] ??= { kids: {} });
    t.hit = hit;
  }
/** The node below `t` for the path segment `s`. An array index takes the `*` branch. `undefined`: nothing below is wanted. */
const step = (t: Trie | undefined, s: string | number): Trie | undefined =>
  t === undefined ? undefined : typeof s === "number" ? t.item : Object.hasOwn(t.kids, s) ? t.kids[s] : undefined;
/** A value that REA wrote at a wanted path, with the name of that path in `WANTED`. */
type Found = [string, unknown];
/** A wanted value while the reader collects it: its raw text, as far as it came. */
type Capture = { hit: string; text: string };

/** REA's limit record from its output in either form. `{ file }` reads the file one chunk at a time, because REA output
 * of a hardened build is more than 70 MB. A string is output that is already in memory. Output that is not one complete
 * REA document gives no record. */
export function readReaRecord(out: string | { file: string }): ReaRecord {
  const json = chunks(out);
  try {
    return assemble(jsonFound(json));
  } catch {
    /* not the JSON form */
  } finally {
    json.return(undefined);
  }
  try {
    return assemble(toonFound(chunks(out)));
  } catch {
    /* not the toon form */
  }
  return NONE;
}

/** The record from the wanted values. The refusal needs its four fields. Any other document is no limit. */
function assemble(found: Found[]): ReaRecord {
  const all = (hit: string): unknown[] => found.filter((f) => f[0] === hit).map((f) => f[1]);
  const [admission, setting, effectiveValue, requiredValue] = ["admission", "setting", "effectiveValue", "requiredValue"].map((hit) => all(hit)[0]);
  // REA 6.10.1 writes `code: truncated`; REA 7.0.0 writes `code: partial` with `details.truncated: true`.
  if ((all("code")[0] === "truncated" || all("truncated")[0] === true) && typeof admission === "string" && typeof setting === "string" && typeof effectiveValue === "number" && typeof requiredValue === "number")
    return { limitHit: true, kind: "refusal", admission, setting, effectiveValue, requiredValue };
  const count = (hit: string): boolean => all(hit).some((n) => typeof n === "number" && n > 0);
  const status =
    all("status").find((s): s is "limited" | "not-examined" => s === "limited" || s === "not-examined") ??
    (count("limited") ? "limited" : count("notExamined") ? "not-examined" : undefined);
  if (status === undefined) return NONE;
  const summary = all("summaryLimits").filter((x): x is string => typeof x === "string" && x.startsWith(SEMANTIC)).map((x) => x.slice(SEMANTIC.length).replaceAll("_", "-"));
  return { limitHit: true, kind: "coverage", status, limits: [...new Set([...all("limits").flat(), ...summary].filter((x): x is string => typeof x === "string"))] };
}

/** The output in chunks of at most `CHUNK` characters. A character that crosses a chunk boundary waits for the next chunk. */
function* chunks(out: string | { file: string }): Generator<string> {
  if (typeof out === "string") {
    if (out) yield out;
    return;
  }
  const fd = openSync(out.file, "r");
  try {
    const buf = Buffer.allocUnsafe(CHUNK);
    const decoder = new TextDecoder();
    for (let n = readSync(fd, buf, 0, CHUNK, null); n > 0; n = readSync(fd, buf, 0, CHUNK, null)) yield decoder.decode(buf.subarray(0, n), { stream: true });
    yield decoder.decode();
  } finally {
    closeSync(fd);
  }
}

/** The JSON form (`JSON.stringify` output): one pass over the characters. `open` holds each container that is not
 * closed, with the node of its path. A wanted container keeps its raw text in `box` while it is open. */
function jsonFound(src: Iterable<string>): Found[] {
  const it = src[Symbol.iterator]();
  const found: Found[] = [];
  const open: { array: boolean; trie?: Trie; cap?: Capture; outer?: Capture }[] = [];
  let chunk = "", i = 0, held = -1, state = "value", leaf: Capture | undefined, box: Capture | undefined;
  let trie: Trie | undefined = ROOT;
  const next = (): number => {
    if (held !== -1) {
      const c = held;
      held = -1;
      return c;
    }
    while (i >= chunk.length) {
      const n = it.next();
      if (n.done) return -1;
      chunk = n.value;
      i = 0;
    }
    const c = chunk.charCodeAt(i++);
    const live = leaf ?? box;
    if (live && (live.text += String.fromCharCode(c)).length > MAX_VALUE) throw UNREADABLE;
    return c;
  };
  const space = (c: number): boolean => c === 32 || (c >= 9 && c <= 13);
  /** One string, from after its opening quote to its closing quote. Its raw text with quotes when `keep`. */
  const string = (keep: boolean): string => {
    let out = keep ? '"' : "";
    for (let c = next(); c !== 34; c = next()) {
      if (c === -1) throw UNREADABLE;
      if (keep) out += String.fromCharCode(c);
      if (c === 92) {
        const e = next();
        if (e === -1) throw UNREADABLE;
        if (keep) out += String.fromCharCode(e);
      }
    }
    return keep ? `${out}"` : "";
  };
  const finish = (cap: Capture): void => {
    found.push([cap.hit, JSON.parse(cap.text)]);
  };
  /** After the root value closes, only whitespace can come. */
  const tail = (): Found[] => {
    for (let t = next(); t !== -1; t = next()) if (!space(t)) throw UNREADABLE;
    return found;
  };
  const close = (): Found[] | undefined => {
    const top = open.pop();
    if (!top) throw UNREADABLE;
    box = top.outer;
    if (top.cap) finish(top.cap);
    return open.length === 0 ? tail() : undefined;
  };
  for (;;) {
    if (state === "value") leaf = trie?.hit === undefined ? undefined : { hit: trie.hit, text: "" };
    let c = next();
    while (space(c)) c = next();
    if (c === -1) throw UNREADABLE;
    const top = open.at(-1);
    if (state === "value") {
      if (c === 34) string(false);
      else if (c === 123 || c === 91) {
        open.push({ array: c === 91, trie, cap: leaf, outer: box });
        if (leaf !== undefined) box = leaf;
        if (c === 91) trie = step(trie, 0);
        else state = "key";
        leaf = undefined;
        continue;
      } else if (c === 93 && top?.array) {
        const done = close(); // an empty array
        if (done) return done;
        leaf = undefined;
        state = "after";
        continue;
      } else if (c === 45 || c === 43 || c === 46 || (c >= 48 && c <= 57) || c === 102 || c === 110 || c === 116) {
        let d = next();
        while (d !== -1 && !space(d) && d !== 44 && d !== 125 && d !== 93) d = next();
        if (d === -1) throw UNREADABLE;
        held = d;
        if (leaf) leaf.text = leaf.text.slice(0, -1);
      } else throw UNREADABLE;
      if (leaf) finish(leaf);
      leaf = undefined;
      state = "after";
    } else if (state === "key") {
      if (c === 125) {
        const done = close();
        if (done) return done;
        state = "after";
      } else {
        if (c !== 34 || !top) throw UNREADABLE;
        const raw = string(top.trie !== undefined);
        let d = next();
        while (space(d)) d = next();
        if (d !== 58) throw UNREADABLE;
        trie = top.trie === undefined ? undefined : step(top.trie, raw.includes("\\") ? JSON.parse(raw) : raw.slice(1, -1));
        state = "value";
      }
    } else if (c === 44 && top) {
      if (top.array) {
        trie = step(top.trie, 0);
        state = "value";
      } else state = "key";
    } else if ((c === 125 || c === 93) && top?.array === (c === 93)) {
      const done = close();
      if (done) return done;
    } else throw UNREADABLE;
  }
}

/** The toon form, as REA writes it (indent 2, comma delimiter, no key folding): one pass over the lines. The stack
 * holds each block that is open. An object has its keys at depth `at`. A list or a table has its header at depth
 * `at` and its elements at `at + 1`; `owed` is the count that the header still owes. A table field is a key path:
 * toon 4 (REA 7.0.0) writes rows of nested objects with a header such as `{a,b{c,d}}`. */
function toonFound(src: Iterable<string>): Found[] {
  const found: Found[] = [];
  const stack: { kind: "object" | "list" | "table"; at: number; trie?: Trie; owed: number; fields?: string[][] }[] = [{ kind: "object", at: 0, trie: ROOT, owed: 0 }];
  /** One `key: value` line at depth `at`. A block goes on the stack; a wanted value goes to `found`. */
  const kv = (text: string, at: number, trie: Trie | undefined): void => {
    const quote = text[0] === '"' ? closingQuote(text) : -1;
    const cut = quote === -1 ? text.search(/[\[{:]/) : quote + 1;
    if (cut === -1) throw UNREADABLE;
    const name = quote === -1 ? text.slice(0, cut) : JSON.parse(text.slice(0, cut));
    const rest = text.slice(cut);
    const list = /^\[(\d+)\]/.exec(rest);
    let pos = list ? list[0].length : 0;
    let fields: string[][] | undefined;
    if (list && rest[pos] === "{") {
      const end = closingBrace(rest, pos);
      if (end === -1) throw UNREADABLE;
      fields = fieldPaths(rest.slice(pos + 1, end));
      pos = end + 1;
    }
    if (rest[pos] !== ":") throw UNREADABLE;
    const count = list?.[1];
    const value = trimSpaces(rest.slice(pos + 1));
    const node = step(trie, name);
    if (value === "") {
      if (fields !== undefined) stack.push({ kind: "table", at, trie: step(node, 0), owed: Number(count), fields });
      else if (list) stack.push({ kind: "list", at: quote === -1 && name === "" ? at - 1 : at, trie: node, owed: Number(count) });
      else stack.push({ kind: "object", at: at + 1, trie: node, owed: 0 });
    } else if (fields !== undefined) throw UNREADABLE;
    else if (node?.hit !== undefined) found.push([node.hit, list ? split(value).map(primitive) : value === "[]" ? [] : primitive(value)]);
  };
  for (const line of lines(src)) {
    const pad = line.search(/[^ ]/);
    if (pad === -1) continue; // a blank line; the toon decoder skips it too
    if (pad % 2 !== 0) throw UNREADABLE;
    const text = line.slice(pad), depth = pad / 2;
    const top = stack.at(-1);
    if (top?.kind === "table" && top.at === depth - 1 && top.owed > 0 && isRow(text)) {
      top.owed--;
      if (top.trie) {
        const cells = split(text);
        top.fields!.forEach((f, i) => {
          const hit = f.reduce<Trie | undefined>(step, top.trie)?.hit;
          if (hit !== undefined && i < cells.length) found.push([hit, primitive(cells[i]!)]);
        });
      }
      continue;
    }
    for (let t = stack.at(-1); t && (t.kind === "object" ? t.at > depth : t.at >= depth); t = stack.at(-1)) {
      if (t.owed > 0) throw UNREADABLE;
      stack.pop();
    }
    if (text === "-" || text.startsWith("- ")) {
      const list = stack.at(-1);
      if (list?.kind !== "list" || list.at !== depth - 1 || list.owed === 0) throw UNREADABLE;
      list.owed--;
      const rest = text.slice(2);
      const item = { kind: "object" as const, at: depth + 1, trie: step(list.trie, 0), owed: 0 };
      stack.push(item);
      if (unquoted(rest, ":") !== -1) kv(rest, item.at, item.trie);
      else if (rest !== "" && rest !== "[]" && rest !== "{}" && list.trie?.hit !== undefined) found.push([list.trie.hit, primitive(rest)]);
    } else {
      const ctx = stack.at(-1);
      if (ctx?.kind !== "object" || ctx.at !== depth) throw UNREADABLE;
      kv(text, depth, ctx.trie);
    }
  }
  return found;
}

/** The output in lines. A line that crosses a chunk boundary comes out whole. */
function* lines(src: Iterable<string>): Generator<string> {
  let rest = "";
  for (const chunk of src) {
    for (let from = 0, nl = chunk.indexOf("\n"); ; nl = chunk.indexOf("\n", from)) {
      if (nl === -1) {
        rest += chunk.slice(from);
        break;
      }
      yield rest + chunk.slice(from, nl);
      rest = "";
      from = nl + 1;
    }
  }
  if (rest !== "") yield rest;
}

/** The index of the first `ch` in `text` that is outside quotes and not escaped; -1 when there is none. */
const unquoted = (text: string, ch: string): number => {
  for (let i = 0, quote = false; i < text.length; i++) {
    const c = text[i];
    if (c === "\\") i++;
    else if (c === '"') quote = !quote;
    else if (!quote && c === ch) return i;
  }
  return -1;
};

/** The index of the quote that closes the quoted string that starts at `text[0]`; -1 when there is none. */
const closingQuote = (text: string): number => {
  for (let i = 1; i < text.length; i++) if (text[i] === "\\") i++;
  else if (text[i] === '"') return i;
  return -1;
};

/** The index of the `}` that closes the `{` at `text[from]`, outside quotes; -1 when there is none. */
const closingBrace = (text: string, from: number): number => {
  for (let i = from, depth = 0, quote = false; i < text.length; i++) {
    const c = text[i];
    if (c === "\\") i++;
    else if (c === '"') quote = !quote;
    else if (!quote && c === "{") depth++;
    else if (!quote && c === "}" && --depth === 0) return i;
  }
  return -1;
};

/** The key paths of the fields of a table header (the text in its outer braces): `a,b{c,d}` gives a, b.c and b.d. */
const fieldPaths = (text: string): string[][] => {
  const paths: string[][] = [];
  const prefix: string[] = [];
  let name: string | undefined;
  for (let i = 0, from = 0; i <= text.length; i++) {
    const c = text[i];
    if (c === '"') {
      const end = i + closingQuote(text.slice(i));
      name = JSON.parse(text.slice(i, end + 1));
      i = end;
    } else if (c === "{" || c === "," || c === "}" || c === undefined) {
      // An unquoted name is the text since the last separator; after a `}` that text is empty and names nothing.
      if (name === undefined && trimSpaces(text.slice(from, i)) !== "") name = trimSpaces(text.slice(from, i));
      if (c === "{") prefix.push(name ?? "");
      else if (name !== undefined) paths.push([...prefix, name]);
      if (c === "}") prefix.pop();
      name = undefined;
      from = i + 1;
    }
  }
  return paths;
};

/** Toon trims spaces only: other whitespace (U+2028, NBSP, tab) is part of the value. */
const trimSpaces = (text: string): string => text.replace(/^ +| +$/g, "");

/** The values of an inline list, each one trimmed. */
const split = (text: string): string[] => {
  const values: string[] = [];
  let quote = false, from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\\") i++;
    else if (c === '"') quote = !quote;
    else if (c === "," && !quote) {
      values.push(trimSpaces(text.slice(from, i)));
      from = i + 1;
    }
  }
  values.push(trimSpaces(text.slice(from)));
  return values;
};

/** A toon value as `toon` reads it: a quoted string has the JSON escapes. */
const primitive = (text: string): unknown => (text[0] === '"' ? JSON.parse(text) : text === "true" ? true : text === "false" ? false : text === "null" ? null : /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(text) ? Number(text) : text);

/** A tabular row has no colon outside quotes, or its comma comes before that colon (toon `isDataRow`). */
const isRow = (text: string): boolean => {
  const colon = unquoted(text, ":");
  const comma = unquoted(text, ",");
  return colon === -1 || (comma !== -1 && comma < colon);
};
