/**
 * BLA `bla_bind_scope` (refs #121): writes a public `bind-scope.json` contract and puts a `BLA_BIND_SCOPE_CHECK` IIFE at the top of the entry file.
 * The check embeds its own terms and refuses to run out of scope. It is a public license gate, so ReClarity reports it and keeps it: removing it would bypass the license.
 */
import { readFileSync } from "node:fs";
import { basename, extname } from "node:path";

export const BIND_SCOPE_MARKER = "BLA_BIND_SCOPE_CHECK";
const MAX_JS = 16 * 1024 * 1024;

const isContract = (path: string) => basename(path) === "bind-scope.json" || basename(path).endsWith(".bind-scope.json");
const hasCheck = (path: string, size: number) =>
  [".js", ".cjs", ".mjs"].includes(extname(path)) && size <= MAX_JS && readFileSync(path, "utf8").includes(`function ${BIND_SCOPE_MARKER}(`);

/** Where a file is bla_bind_scope output: the contract or the entry with the check. Empty for other files. */
export function bindScopeWhere(path: string, size: number): string[] {
  if (isContract(path)) return [`${path} (bind-scope contract)`];
  return hasCheck(path, size) ? [`${path} (${BIND_SCOPE_MARKER})`] : [];
}

/** Sanitize report lines for bla_bind_scope output; the file is still copied unchanged. */
export function bindScopeActions(path: string, size: number): { kind: "copied"; path: string; detail: string }[] {
  if (isContract(path)) return [{ kind: "copied", path, detail: "bla_bind_scope contract (bind-scope.json): public license record, kept" }];
  if (!hasCheck(path, size)) return [];
  return [{ kind: "copied", path, detail: `${BIND_SCOPE_MARKER}: public license gate from bla_bind_scope, kept; the program refuses to run outside its domains and dates` }];
}
