// BLA 3.8.0 weaves calls to its string decoder into the customer code: `_decode(_h="<hex>", _k=<n>)`, where the decoder XORs the bytes
// with a key that is a constant of the preamble. The decoder is deterministic, so each call becomes the string it returns, and the
// preamble then has no caller left in the customer code (pysrc.ts keeps the file while a name of the preamble is still used there).
// shortcut: only the 3.8.0 decoder shape (`def NAME(_h="", _k=0)` with `(((KEY ^ _k) + _i * M) & 255)`) is read; any other shape gives undefined.

const DECODER = /^def (\w+)\(_h="", _k=0\):/m;
const STEP = /\(\(\((\w+) \^ _k\) \+ _i \* (\d+)\) & 255\)/;

/** A Python string literal that holds exactly `s`: ASCII only, `\uXXXX` or `\UXXXXXXXX` for other code points. */
function pyLiteral(s: string): string {
  let out = '"';
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (ch === '"' || ch === "\\") out += "\\" + ch;
    else if (c >= 0x20 && c < 0x7f) out += ch;
    else out += c < 0x10000 ? "\\u" + c.toString(16).padStart(4, "0") : "\\U" + c.toString(16).padStart(8, "0");
  }
  return out + '"';
}

/** The decoder's result for hex `h` and key `k`: XOR each byte with `(key ^ k) + i * mul` (low 8 bits); invalid UTF-8 or odd hex gives "" like the decoder's `except`. */
function decode(h: string, k: number, key: number, mul: number): string {
  if (h.length % 2 || !/^[0-9a-fA-F]*$/.test(h)) return "";
  const bytes = Buffer.from(h, "hex");
  for (let i = 0; i < bytes.length; i++) bytes[i] = bytes[i]! ^ (((key ^ k) + i * mul) & 255);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return "";
  }
}

/** `text` with every woven decoder call replaced by its string, or undefined when the decoder or its key is not in the 3.8.0 shape. */
export function inlineWovenDecodes(text: string): string | undefined {
  const def = DECODER.exec(text);
  const step = STEP.exec(text);
  if (!def || !step || step[1] === undefined) return undefined;
  const key = new RegExp(`^${step[1]} = 0x([0-9a-fA-F]+) \\| 1\\r?$`, "m").exec(text);
  if (!key) return undefined;
  const value = (parseInt(key[1]!, 16) | 1) >>> 0;
  const calls = new RegExp(`\\b${def[1]}\\("([0-9a-fA-F]*)", (\\d+)\\)`, "g");
  return text.replace(calls, (_m, h: string, k: string) => pyLiteral(decode(h, Number(k), value, Number(step[2]))));
}
