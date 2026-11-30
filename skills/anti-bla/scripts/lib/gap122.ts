// Issue #122: BLA 3.3.1 / 3.5.6 MBA predicates `(Math.imul(S ^ c, S ^ c) & 7) === k` on function-local seeds.
// BLA 3.6.1 declares them inside each function, after the top-level seed has folded to a literal:
//   const S = (-778169095)                                                   one fixed number
//   const S = ((-778169095) ^ (typeof p === "number" ? (p & 255) << 8 : 0)) >>> 0   low byte fixed, high bits vary
// A predicate that reads only the low bits gives one answer for every value S can hold, so it folds.
import { reboundNames, walk, type AnyNode, type Program, type Seed } from "./js.ts";

const num = (x: AnyNode): number | undefined => {
  if (x.type === "Literal" && typeof x.value === "number") return x.value;
  if (x.type === "UnaryExpression" && x.operator === "-" && x.argument.type === "Literal" && typeof x.argument.value === "number") return -x.argument.value;
  return undefined;
};

/** Low 8 bits provably 0: `e << n` (n >= 8), a literal multiple of 256, `x & M` with such a side, or `^`/`|`/`?:` of two such values. */
function lowByteZero(x: AnyNode): boolean {
  const v = num(x);
  if (v !== undefined) return Number.isInteger(v) && (v & 255) === 0;
  if (x.type === "ConditionalExpression") return lowByteZero(x.consequent) && lowByteZero(x.alternate);
  if (x.type !== "BinaryExpression" || x.left.type === "PrivateIdentifier") return false;
  if (x.operator === "<<") return (num(x.right) ?? 0) >= 8 && (num(x.right) ?? 0) < 32;
  if (x.operator === "&") return lowByteZero(x.left) || lowByteZero(x.right);
  return (x.operator === "^" || x.operator === "|") && lowByteZero(x.left) && lowByteZero(x.right);
}

// high 24 bits: zero, all ones, and pseudo-random values
const HIGH = [0, 0xffffff, ...Array.from({ length: 62 }, (_, i) => (Math.imul(i + 1, 2654435761) >>> 8) & 0xffffff)];

/** Values a seed initializer can hold, or undefined for an unknown shape. */
function seedSamples(init: AnyNode): number[] | undefined {
  const fixed = num(init);
  if (fixed !== undefined) return Number.isInteger(fixed) ? [fixed] : undefined;
  const unsigned = init.type === "BinaryExpression" && init.operator === ">>>" && num(init.right) === 0;
  const x = unsigned && init.type === "BinaryExpression" ? init.left : init;
  if (x.type !== "BinaryExpression" || x.operator !== "^") return undefined;
  const lit = num(x.left) ?? num(x.right);
  const rest = num(x.left) !== undefined ? x.right : x.left;
  if (lit === undefined || !Number.isInteger(lit) || rest.type === "PrivateIdentifier" || !lowByteZero(rest)) return undefined;
  return HIGH.map((h) => (unsigned ? (lit ^ (h << 8)) >>> 0 : lit ^ (h << 8)));
}

/** Names that a `Math.*` call argument reads. */
function mathArgNames(program: Program): Set<string> {
  const names = new Set<string>();
  walk(program, (n) => {
    if (n.type !== "CallExpression" || n.callee.type !== "MemberExpression" || n.callee.object.type !== "Identifier" || n.callee.object.name !== "Math") return;
    for (const a of n.arguments) walk(a, (x) => void (x.type === "Identifier" && names.add(x.name)));
  });
  return names;
}

/** `const` seeds at any depth, bound once in the file and read by a `Math.imul` argument, in the two shapes above. */
export function localSeeds(program: Program): Seed[] {
  const rebound = reboundNames(program);
  const imulRead = mathArgNames(program);
  const out: Seed[] = [];
  walk(program, (n) => {
    if (n.type !== "VariableDeclaration" || n.kind !== "const") return;
    for (const d of n.declarations) {
      if (d.id.type !== "Identifier" || rebound.has(d.id.name) || !imulRead.has(d.id.name) || !d.init) continue;
      let init: AnyNode = d.init;
      while (init.type === "ParenthesizedExpression") init = init.expression;
      const samples = seedSamples(init);
      if (samples) out.push({ name: d.id.name, samples });
    }
  });
  return out;
}

// shortcut: text match, not AST; counts plain JS files only, not files inside an asar.
const MBA = /\(\s*Math\.imul\(\s*([\w$]+)\s*\^\s*[^,()]+,\s*\1\s*\^\s*[^,()]+\)\s*&\s*7\s*\)/g;

/** Report line for `Math.imul` predicate forms the fold left in a file, so the count and the file are named. */
export function mbaNote(path: string, code: string): string | undefined {
  const n = code.match(MBA)?.length ?? 0;
  return n ? `${path}: ${n} Math.imul predicate forms not folded` : undefined;
}
