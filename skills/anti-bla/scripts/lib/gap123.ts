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

/** `a?.x`: an optional member read on a name. */
const isPick = (n: AnyNode): boolean => n.type === "ChainExpression" && n.expression.type === "MemberExpression" && n.expression.object.type === "Identifier";

export function foldWeave(src: string, program: Program): WeaveResult {
  const rebound = reboundNames(program);
  const holders: { name: string; index: number; links: { start: number; end: number; yes: AnyNode; no: AnyNode }[]; fn: AnyNode }[] = [];
  walk(program, (n) => {
    if (n.type !== "FunctionDeclaration" || !n.id) return;
    n.params.forEach((p, index) => {
      if (p.type !== "Identifier") return;
      const links: (typeof holders)[number]["links"] = [];
      walk(n.body, (c) => {
        if (c.type === "VariableDeclarator" && c.init?.type === "ConditionalExpression" && c.init.test.type === "Identifier" && c.init.test.name === p.name && isPick(c.init.consequent) && isPick(c.init.alternate))
          links.push({ start: c.init.start, end: c.init.end, yes: c.init.consequent, no: c.init.alternate });
      });
      if (links.length && n.id) holders.push({ name: n.id.name, index, links, fn: n });
    });
  });
  let folded = 0;
  let kept = 0;
  const edits: { start: number; end: number; text: string }[] = [];
  for (const h of holders) {
    const arg = h.fn.type === "FunctionDeclaration" ? h.fn.params[h.index] : undefined;
    const param = arg?.type === "Identifier" ? arg.name : "";
    const value = !rebound.has(h.name) && !rebound.has(param) && !writes(h.fn, param) ? oneLiteral(program, h.name, h.fn, h.index) : undefined;
    if (value === undefined) {
      kept += h.links.length;
      continue;
    }
    for (const l of h.links) {
      const arm = value ? l.yes : l.no;
      edits.push({ start: l.start, end: l.end, text: src.slice(arm.start, arm.end) });
    }
    folded += h.links.length;
  }
  let code = src;
  for (const e of edits.sort((a, b) => b.start - a.start)) code = code.slice(0, e.start) + e.text + code.slice(e.end);
  return { code, folded, kept };
}

/** True when the function body writes `name` or reads `arguments` (which can alias the parameter). */
function writes(fn: AnyNode, name: string): boolean {
  let hit = false;
  walk(fn, (n) => {
    if (n.type === "AssignmentExpression" && n.left.type === "Identifier" && n.left.name === name) hit = true;
    else if (n.type === "UpdateExpression" && n.argument.type === "Identifier" && n.argument.name === name) hit = true;
    else if (n.type === "Identifier" && n.name === "arguments") hit = true;
  });
  return hit;
}

/** The truthiness of the literal every call of `name` passes at `index`; undefined when any reference is not such a call. */
function oneLiteral(program: Program, name: string, decl: AnyNode, index: number): boolean | undefined {
  const callees = new Set<AnyNode>();
  let raw: string | undefined;
  let value: unknown;
  let ok = true;
  walk(program, (n) => {
    if (n.type !== "CallExpression" || n.callee.type !== "Identifier" || n.callee.name !== name) return;
    callees.add(n.callee);
    const a = n.arguments[index];
    if (a?.type !== "Literal" || (raw !== undefined && a.raw !== raw)) ok = false;
    else ({ raw, value } = a);
  });
  // every other reference (export, alias, member key) may reach the function with another value
  walk(program, (n) => {
    if (n.type === "Identifier" && n.name === name && !callees.has(n) && !(decl.type === "FunctionDeclaration" && n === decl.id)) ok = false;
  });
  return ok && raw !== undefined ? Boolean(value) : undefined;
}
