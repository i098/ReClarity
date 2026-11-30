// BLA `bla_encrypt_strings` (3.6.x): a literal XOR table, a literal key, and a fixed decoder `NAME(i)` with `_blaS`/`_blaT` aliases.
// Decode every `NAME(i)` / `_blaS(i)` call with a literal index into the string literal it returns; the prune then drops the unreached stub.
import { parseJs, walk } from "./js.ts";

const DECODER =
  /function ([\w$]+)\(i\)\{var e=([\w$]+)\[i\],k=([\w$]+),kl=k\.length,o=new Uint8Array\(e\.length\);for\(var j=0;j<e\.length;j\+\+\)\{var kb=k\[\(j\+i\*31\)%kl\],ks=k\[\(i\*7\+\(j>>2\)\)%kl\];o\[j\]=\(e\[j\]\^\(kb\^\(\(ks\+i\*73\+j\*19\)&255\)\)\)&255;\}/;
const ROW = /"([\d,]*)"\.split\(","\)\.map\(Number\)/g;
const esc = (s: string) => s.replace(/\$/g, "\\$");

const bytes = (csv: string): number[] => (csv ? csv.split(",").map(Number) : []);

/** Decode row `i` exactly as BLA's runtime stub does. */
export function decodeRow(row: number[], key: number[], i: number): string {
  const kl = key.length;
  const o = new Uint8Array(row.length);
  for (let j = 0; j < row.length; j++) {
    const kb = key[(j + i * 31) % kl] ?? 0;
    const ks = key[(i * 7 + (j >> 2)) % kl] ?? 0;
    o[j] = ((row[j] ?? 0) ^ (kb ^ ((ks + i * 73 + j * 19) & 255))) & 255;
  }
  return new TextDecoder().decode(o);
}

/** The stub is global in a classic script, so the prune keeps it; cut it once no code names it. */
function cutStub(code: string, fn: string, table: string, ks: string): string {
  const stub = new RegExp(`var ${esc(table)}=\\[[^\\]]*\\];var ${esc(ks)}="[\\d,]+"\\.split\\(","\\)\\.map\\(Number\\);function ${esc(fn)}\\(i\\)\\{[^]*?\\}var _blaS=${esc(fn)};var _blaT=${esc(table)};`).exec(code);
  if (!stub) return code;
  const rest = code.slice(0, stub.index) + code.slice(stub.index + stub[0].length);
  return [table, ks, fn, "_blaS", "_blaT"].some((n) => new RegExp(`(?<![\\w$])${esc(n)}(?![\\w$])`).test(rest)) ? code : rest;
}

/** Calls `NAME(i)` / `_blaS(i)` with a literal index, each with its decoded string. */
function decodedCalls(src: string, names: Set<string>, rows: number[][], key: number[]): { start: number; end: number; text: string }[] {
  const cuts: { start: number; end: number; text: string }[] = [];
  walk(parseJs(src), (n) => {
    if (n.type !== "CallExpression" || n.callee.type !== "Identifier" || !names.has(n.callee.name) || n.arguments.length !== 1) return;
    const a = n.arguments[0];
    if (a?.type !== "Literal" || typeof a.value !== "number") return;
    const row = rows[a.value];
    if (row) cuts.push({ start: n.start, end: n.end, text: JSON.stringify(decodeRow(row, key, a.value)) });
  });
  return cuts;
}

/** Replace each decoder call with a literal index by its plain string. Returns the new code and the count of calls decoded. */
export function decodeBlaStrings(src: string): { code: string; decoded: number } {
  const d = DECODER.exec(src);
  if (!d) return { code: src, decoded: 0 };
  const [, fn = "", table = "", ks = ""] = d;
  const t = new RegExp(`var ${esc(table)}=\\[((?:"[\\d,]*"\\.split\\(","\\)\\.map\\(Number\\),?)*)\\];`).exec(src);
  const k = new RegExp(`var ${esc(ks)}="([\\d,]+)"\\.split\\(","\\)\\.map\\(Number\\);`).exec(src);
  if (!t || !k) return { code: src, decoded: 0 };
  const names = new Set(src.includes(`var _blaS=${fn};`) ? [fn, "_blaS"] : [fn]);
  const cuts = decodedCalls(src, names, [...(t[1] ?? "").matchAll(ROW)].map((m) => bytes(m[1] ?? "")), bytes(k[1] ?? ""));
  let code = src;
  for (const c of cuts.sort((x, y) => y.start - x.start)) code = code.slice(0, c.start) + c.text + code.slice(c.end);
  return { code: cutStub(code, fn, table, ks), decoded: cuts.length };
}
