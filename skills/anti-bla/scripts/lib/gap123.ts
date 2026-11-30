// BLA 3.6.1 weaves a selector pyramid into real code behind a call parameter:
// `function F(_flag, ...) { const a1 = _flag ? a0?.x : a0?.y; ... }` (issue #123).
// The guard is a runtime value, so the seed fold keeps it. When F is bound once, the parameter is never
// written, and every reference to F is a direct call whose argument there is the same literal, the guard
// has one value: fold each link to its taken arm. Otherwise count the links that stay, per file.
import { reboundNames, walk, type AnyNode, type Program } from "./js.ts";

export interface WeaveResult {
  code: string;
  /** Pyramid links folded to one arm. */
  folded: number;
  /** Pyramid links kept: some call site passes a runtime value or a different literal. */
  kept: number;
}

interface Link {
  start: number;
  end: number;
  yes: AnyNode;
  no: AnyNode;
}

interface Holder {
  name: string;
  param: string;
  index: number;
  links: Link[];
  fn: AnyNode;
  id: AnyNode;
}

/** `a?.x`: an optional member read on a name. */
const isPick = (n: AnyNode): boolean => n.type === "ChainExpression" && n.expression.type === "MemberExpression" && n.expression.object.type === "Identifier";

/** `const aN = param ? aM?.x : aM?.y` declarators in `body`. */
function linksOf(body: AnyNode, param: string): Link[] {
  const links: Link[] = [];
  walk(body, (c) => {
    if (c.type !== "VariableDeclarator" || c.init?.type !== "ConditionalExpression") return;
    const t = c.init;
    if (t.test.type === "Identifier" && t.test.name === param && isPick(t.consequent) && isPick(t.alternate)) links.push({ start: t.start, end: t.end, yes: t.consequent, no: t.alternate });
  });
  return links;
}

function holdersOf(program: Program): Holder[] {
  const holders: Holder[] = [];
  walk(program, (n) => {
    if (n.type !== "FunctionDeclaration" || !n.id) return;
    const id = n.id;
    n.params.forEach((p, index) => {
      const links = p.type === "Identifier" ? linksOf(n.body, p.name) : [];
      if (p.type === "Identifier" && links.length) holders.push({ name: id.name, param: p.name, index, links, fn: n, id });
    });
  });
  return holders;
}

export function foldWeave(src: string, program: Program): WeaveResult {
  const rebound = reboundNames(program);
  const result: WeaveResult = { code: src, folded: 0, kept: 0 };
  const edits: { start: number; end: number; text: string }[] = [];
  for (const h of holdersOf(program)) {
    const value = rebound.has(h.name) || rebound.has(h.param) || writes(h.fn, h.param) ? undefined : oneLiteral(program, h);
    if (value === undefined) result.kept += h.links.length;
    else {
      result.folded += h.links.length;
      for (const l of h.links) edits.push({ start: l.start, end: l.end, text: src.slice((value ? l.yes : l.no).start, (value ? l.yes : l.no).end) });
    }
  }
  for (const e of edits.sort((a, b) => b.start - a.start)) result.code = result.code.slice(0, e.start) + e.text + result.code.slice(e.end);
  return result;
}

/** The name an assignment or update writes, if it is a plain identifier. */
function written(n: AnyNode): string | undefined {
  const target = n.type === "AssignmentExpression" ? n.left : n.type === "UpdateExpression" ? n.argument : undefined;
  return target?.type === "Identifier" ? target.name : undefined;
}

/** True when the function body writes `name` or reads `arguments` (which can alias the parameter). */
function writes(fn: AnyNode, name: string): boolean {
  let hit = false;
  walk(fn, (n) => {
    hit ||= written(n) === name || (n.type === "Identifier" && n.name === "arguments");
  });
  return hit;
}

/** The truthiness of the literal every call of the holder passes at its index; undefined when any reference is not such a call. */
function oneLiteral(program: Program, h: Holder): boolean | undefined {
  const callees = new Set<AnyNode>([h.id]);
  const raws = new Set<string | undefined>();
  let value: unknown;
  walk(program, (n) => {
    if (n.type !== "CallExpression" || n.callee.type !== "Identifier" || n.callee.name !== h.name) return;
    callees.add(n.callee);
    const a = n.arguments[h.index];
    raws.add(a?.type === "Literal" ? a.raw : undefined);
    if (a?.type === "Literal") value = a.value;
  });
  // every other reference (export, alias, member key) may reach the function with another value
  let escapes = false;
  walk(program, (n) => {
    escapes ||= n.type === "Identifier" && n.name === h.name && !callees.has(n);
  });
  return !escapes && raws.size === 1 && !raws.has(undefined) ? Boolean(value) : undefined;
}
