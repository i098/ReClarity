// WebAssembly binary: find and drop BLA decoys (alias exports, decoy custom sections) and the opaque-false
// "flower" blocks BLA 3.7 wraps around each function body. Shapes from BLA src/shields/formats/wasm.ts.
// Imports, types and real code stay byte for byte. Renamed exports keep the BLA name: BLA keeps no map in the file.
const MAGIC = Buffer.from([0x00, 0x61, 0x73, 0x6d]);

/** Alias export BLA appends: `enclave_export_<hex4>_<i>_eeee...`. `bla_enclave_verify_*` is the name BLA gives these in its interface plan. */
const DECOY_EXPORT = /^(enclave_export_|bla_enclave_verify_)/;
/** Custom sections BLA appends: manifest, attestation, canary, diagnostics, honey names, interface plan. */
const DECOY_SECTION = /^(bla\.|enclave\.attestation\.)/;
const HONEY_MODULE = "tee_hardware_enclave_transport_stub_";

export interface WasmSection {
  id: number;
  /** Whole section: id byte, size, payload. */
  raw: Buffer;
  payload: Buffer;
}
export interface WasmExport {
  name: string;
  kind: number;
  index: number;
  /** Encoded entry bytes, kept as read. */
  raw: Buffer;
}
export interface WasmDecoys {
  /** Export entries that are decoys (name shape, alias of a real export, not named by glue). */
  exports: WasmExport[];
  /** Custom sections that are decoys, by section index. */
  sections: Map<number, string>;
  exportCount: number;
}

const uleb = (b: Buffer, at: number): { value: number; next: number } => {
  let value = 0;
  for (let i = 0; i < 5; i++) {
    const byte = b[at + i];
    if (byte === undefined) throw new Error("truncated LEB128");
    value += (byte & 0x7f) * 2 ** (7 * i);
    if (!(byte & 0x80)) return { value, next: at + i + 1 };
  }
  throw new Error("LEB128 over 32 bits");
};

const encodeUleb = (n: number): Buffer => {
  const out: number[] = [];
  do {
    const byte = n % 128;
    n = Math.floor(n / 128);
    out.push(n > 0 ? byte | 0x80 : byte);
  } while (n > 0);
  return Buffer.from(out);
};

/** Sections of a module, or undefined when the bytes are not a well-framed module. */
export function parseSections(bytes: Buffer): WasmSection[] | undefined {
  if (bytes.length < 8 || !bytes.subarray(0, 4).equals(MAGIC)) return undefined;
  const out: WasmSection[] = [];
  let at = 8;
  try {
    while (at < bytes.length) {
      const { value: size, next } = uleb(bytes, at + 1);
      const end = next + size;
      if (end > bytes.length) return undefined;
      out.push({ id: bytes[at]!, raw: bytes.subarray(at, end), payload: bytes.subarray(next, end) });
      at = end;
    }
  } catch {
    return undefined;
  }
  return out;
}

/** Export entries, or undefined when the section is not exactly framed. */
export function parseExports(payload: Buffer): WasmExport[] | undefined {
  try {
    const { value: count, next } = uleb(payload, 0);
    let at = next;
    const out: WasmExport[] = [];
    for (let i = 0; i < count; i++) {
      const start = at;
      const len = uleb(payload, at);
      const nameEnd = len.next + len.value;
      if (nameEnd >= payload.length) return undefined;
      const idx = uleb(payload, nameEnd + 1);
      out.push({ name: payload.subarray(len.next, nameEnd).toString("utf8"), kind: payload[nameEnd]!, index: idx.value, raw: payload.subarray(start, idx.next) });
      at = idx.next;
    }
    return at === payload.length ? out : undefined;
  } catch {
    return undefined;
  }
}

/** Name and body of a custom section payload. */
function customName(payload: Buffer): { name: string; body: Buffer } | undefined {
  try {
    const { value, next } = uleb(payload, 0);
    if (next + value > payload.length) return undefined;
    return { name: payload.subarray(next, next + value).toString("utf8"), body: payload.subarray(next + value) };
  } catch {
    return undefined;
  }
}

/** True for the `name` section BLA adds: module-name subsection naming a fake enclave transport. */
function isHoneyNameSection(body: Buffer): boolean {
  try {
    if (body[0] !== 0) return false;
    const sub = uleb(body, 1);
    const len = uleb(body, sub.next);
    return body.subarray(len.next, len.next + len.value).toString("utf8").startsWith(HONEY_MODULE);
  } catch {
    return false;
  }
}

/**
 * Decoys in a module. `isNamedByGlue` says the host code names an export, so it stays. A decoy export must
 * also alias a function that a non-decoy export reaches: BLA only aliases real exported functions.
 */
export function findWasmDecoys(sections: WasmSection[], isNamedByGlue: (name: string) => boolean = () => false): WasmDecoys {
  const decoys: WasmDecoys = { exports: [], sections: new Map(), exportCount: 0 };
  sections.forEach((s, i) => {
    if (s.id === 0) {
      const c = customName(s.payload);
      if (c && (DECOY_SECTION.test(c.name) || (c.name === "name" && isHoneyNameSection(c.body)))) decoys.sections.set(i, c.name);
    } else if (s.id === 7) {
      const entries = parseExports(s.payload);
      if (!entries) return;
      decoys.exportCount += entries.length;
      const real = new Set(entries.filter((e) => !DECOY_EXPORT.test(e.name)).map((e) => `${e.kind}:${e.index}`));
      for (const e of entries) if (DECOY_EXPORT.test(e.name) && e.kind === 0 && real.has(`0:${e.index}`) && !isNamedByGlue(e.name)) decoys.exports.push(e);
    }
  });
  return decoys;
}

const M32 = (1n << 32n) - 1n;
const M64 = (1n << 64n) - 1n;

const sleb = (b: Buffer, at: number): { value: bigint; next: number } => {
  let value = 0n;
  let shift = 0n;
  for (let i = at; i < at + 10; i++) {
    const byte = b[i];
    if (byte === undefined) break;
    value |= BigInt(byte & 0x7f) << shift;
    shift += 7n;
    if (!(byte & 0x80)) return { value: byte & 0x40 ? value - (1n << shift) : value, next: i + 1 };
  }
  throw new Error("bad SLEB128");
};

type Eval = (a: bigint, b: bigint) => bigint;
const bin32 = (f: Eval): [number, number, Eval] => [2, 1, (a, b) => f(a & M32, b & M32) & M32];
const bin64 = (f: Eval): [number, number, Eval] => [2, 1, (a, b) => f(a & M64, b & M64) & M64];
/** Pure, non-trapping ops a flower block uses: [pop, push, value when the guard needs it]. */
const PURE: Record<number, [number, number, Eval?]> = {
  0x45: [1, 1, (a) => ((a & M32) === 0n ? 1n : 0n)],
  0x46: [2, 1],
  0x49: bin32((a, b) => (a < b ? 1n : 0n)),
  0x50: [1, 1, (a) => ((a & M64) === 0n ? 1n : 0n)],
  0x67: [1, 1], 0x68: [1, 1], 0x69: [1, 1], 0x77: [2, 1], 0x78: [2, 1],
  0x6a: bin32((a, b) => a + b),
  0x6b: bin32((a, b) => a - b),
  0x6c: bin32((a, b) => a * b),
  0x71: bin32((a, b) => a & b),
  0x72: bin32((a, b) => a | b),
  0x73: bin32((a, b) => a ^ b),
  0x74: bin32((a, b) => a << (b & 31n)),
  0x7e: bin64((a, b) => a * b),
  0x83: bin64((a, b) => a & b),
  0x84: bin64((a, b) => a | b),
  0x85: bin64((a, b) => a ^ b),
  0x1a: [1, 0],
  0x1b: [3, 1],
};
/** Values every local takes when the guard is tested: a flower guard is zero for all of them. */
const SAMPLES = [0n, 1n, 2n, 3n, 0x7fffffffn, M32, M64, 0x12345679n, 0xdeadbeefcafef00dn];

/** True when the guard bytes [at, end) leave one value that is zero for every sample. */
function guardIsFalse(b: Buffer, at: number, end: number): boolean {
  for (const x of SAMPLES) {
    const stack: bigint[] = [];
    for (let p = at; p < end; ) {
      const op = b[p] ?? -1;
      if (op === 0x20) (p = uleb(b, p + 1).next), stack.push(x);
      else if (op === 0x41 || op === 0x42) {
        const c = sleb(b, p + 1);
        stack.push(c.value & (op === 0x41 ? M32 : M64));
        p = c.next;
      } else {
        const f = PURE[op]?.[2];
        const [pop] = PURE[op] ?? [0];
        if (!f || stack.length < pop) return false;
        const args = stack.splice(stack.length - pop, pop);
        stack.push(f(args[0] ?? 0n, args[1] ?? 0n));
        p++;
      }
    }
    if (stack.length !== 1 || stack[0] !== 0n) return false;
  }
  return true;
}

/**
 * End of the flower block at `at` (stack-neutral `guard; if; pure dead body; end` with a guard that is always
 * zero), or undefined. Nothing in it writes state, calls or traps, so dropping it never changes behaviour.
 */
function flowerAt(b: Buffer, at: number, limit: number): number | undefined {
  try {
    let p = at;
    // Guard: consts, local.get and evaluable pure ops up to `if (void)`; guardIsFalse checks its stack shape.
    while (p < limit && !(b[p] === 0x04 && b[p + 1] === 0x40)) {
      const op = b[p] ?? -1;
      if (op === 0x20) p = uleb(b, p + 1).next;
      else if (op === 0x41 || op === 0x42) p = sleb(b, p + 1).next;
      else if (PURE[op]?.[2]) p++;
      else return undefined;
    }
    return p >= limit || p === at || !guardIsFalse(b, at, p) ? undefined : deadBodyEnd(b, p + 2, limit);
  } catch {
    return undefined;
  }
}

/** Stack effect and next offset of a flat pure op at `p` (opcode already read at p - 1), or undefined. */
function flatOp(b: Buffer, op: number, p: number): { next: number; delta: number } | undefined {
  if (op === 0x20) return { next: uleb(b, p).next, delta: 1 };
  if (op === 0x41 || op === 0x42) return { next: sleb(b, p).next, delta: 1 };
  if (op === 0x0d) return { next: uleb(b, p).next, delta: -1 };
  const pure = PURE[op];
  return pure && { next: p, delta: pure[1] - pure[0] };
}

/** Operand stack depth `d` of the open block, depths of the enclosing blocks, and `poly` after a br_table. */
interface BodyScan { p: number; d: number; saved: number[]; poly: boolean }

/** Applies the structured-control op `op` (already read) to `s`; false when the body is not a stack-neutral flower body. */
function controlOp(b: Buffer, op: number, s: BodyScan): boolean {
  if (op === 0x05 || op === 0x0b) {
    if (s.d !== 0 && !s.poly) return false;
    (s.d = op === 0x0b ? (s.saved.pop() ?? 0) : 0), (s.poly = false);
    return true;
  }
  if (op === 0x0e) {
    const n = uleb(b, s.p);
    s.p = n.next;
    for (let i = 0; i <= n.value; i++) s.p = uleb(b, s.p).next;
    return (s.d = 0), (s.poly = true);
  }
  s.d -= op === 0x04 ? 1 : 0;
  if (b[s.p++] !== 0x40 || (s.d < 0 && !s.poly)) return false;
  s.saved.push(s.d), (s.d = 0), (s.poly = false);
  return true;
}

const CONTROL = new Set([0x02, 0x03, 0x04, 0x05, 0x0b, 0x0e]);

/** End of a pure, stack-neutral `if` body starting at `p` (just after `if (void)`), or undefined. Throws on bad LEB128. */
function deadBodyEnd(b: Buffer, p: number, limit: number): number | undefined {
  const s: BodyScan = { p, d: 0, saved: [0], poly: false };
  while (s.p < limit) {
    const op = b[s.p++] ?? -1;
    if (CONTROL.has(op)) {
      if (!controlOp(b, op, s)) return undefined;
      if (!s.saved.length) return s.p;
      continue;
    }
    const f = flatOp(b, op, s.p);
    if (!f || (s.d + f.delta < 0 && !s.poly)) return undefined;
    (s.p = f.next), (s.d = Math.max(s.d + f.delta, 0));
  }
  return undefined;
}

/** Epilogue search reaches this far back from a body's final `end`: BLA's blocks are a few hundred bytes each. */
const EPILOGUE_WINDOW = 1 << 16;

/** Function body without its leading and trailing flower blocks. */
function stripBody(body: Buffer): { body: Buffer; blocks: number } {
  const last = body.length - 1;
  if (body[last] !== 0x0b) return { body, blocks: 0 };
  let p: number;
  try {
    const n = uleb(body, 0);
    p = n.next;
    for (let i = 0; i < n.value; i++) p = uleb(body, p).next + 1;
  } catch {
    return { body, blocks: 0 };
  }
  const codeStart = p;
  let blocks = 0;
  for (let e = flowerAt(body, p, last); e !== undefined; e = flowerAt(body, p, last)) (p = e), blocks++;
  // Chains of flower blocks that end exactly at the final `end`: chain[q] = blocks from q.
  const chain = new Map<number, number>([[last, 0]]);
  let q = last;
  for (let s = last - 1; s >= Math.max(p, last - EPILOGUE_WINDOW); s--) {
    const e = flowerAt(body, s, last);
    const rest = e === undefined ? undefined : chain.get(e);
    if (rest !== undefined) chain.set(s, rest + 1), (q = s);
  }
  blocks += chain.get(q) ?? 0;
  if (!blocks) return { body, blocks };
  return { body: Buffer.concat([body.subarray(0, codeStart), body.subarray(p, q), body.subarray(last)]), blocks };
}

/** Code section payload without flower blocks, or undefined when it has none or is not exactly framed. */
export function stripFlowers(payload: Buffer): { payload: Buffer; blocks: number } | undefined {
  try {
    const count = uleb(payload, 0);
    const parts: Buffer[] = [encodeUleb(count.value)];
    let at = count.next;
    let blocks = 0;
    for (let i = 0; i < count.value; i++) {
      const size = uleb(payload, at);
      const end = size.next + size.value;
      if (end > payload.length) return undefined;
      const s = stripBody(payload.subarray(size.next, end));
      parts.push(encodeUleb(s.body.length), s.body);
      blocks += s.blocks;
      at = end;
    }
    return at === payload.length && blocks ? { payload: Buffer.concat(parts), blocks } : undefined;
  } catch {
    return undefined;
  }
}

/** Module without the decoys and flower blocks. Everything else is copied as read. Undefined when there is nothing to drop. */
export function cleanWasm(bytes: Buffer, isNamedByGlue?: (name: string) => boolean): { buffer: Buffer; droppedExports: number; droppedSections: string[]; flowerBlocks: number } | undefined {
  const sections = parseSections(bytes);
  if (!sections) return undefined;
  const decoys = findWasmDecoys(sections, isNamedByGlue);
  const code = sections.findIndex((s) => s.id === 10);
  const flowers = code < 0 ? undefined : stripFlowers(sections[code]!.payload);
  if (!decoys.exports.length && !decoys.sections.size && !flowers) return undefined;
  const drop = new Set(decoys.exports.map((e) => e.name));
  const parts: Buffer[] = [bytes.subarray(0, 8)];
  sections.forEach((s, i) => {
    if (decoys.sections.has(i)) return;
    if (i === code && flowers) return void parts.push(Buffer.from([10]), encodeUleb(flowers.payload.length), flowers.payload);
    if (s.id !== 7 || !drop.size) return void parts.push(s.raw);
    const kept = parseExports(s.payload)!.filter((e) => !drop.has(e.name));
    const body = Buffer.concat([encodeUleb(kept.length), ...kept.map((e) => e.raw)]);
    parts.push(Buffer.from([7]), encodeUleb(body.length), body);
  });
  return { buffer: Buffer.concat(parts), droppedExports: decoys.exports.length, droppedSections: [...decoys.sections.values()], flowerBlocks: flowers?.blocks ?? 0 };
}
