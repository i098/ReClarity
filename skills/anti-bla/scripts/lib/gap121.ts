/**
 * BLA `bla_bind_scope` (refs #121): writes a public `bind-scope.json` contract and puts a `BLA_BIND_SCOPE_CHECK` IIFE at the top of the entry file.
 * The check embeds its own terms and refuses to run out of scope. It is a public license gate, so ReClarity reports it and keeps it: removing it would bypass the license.
 */
import { readFileSync } from "node:fs";
import { basename } from "node:path";

const MAX_JS = 16 * 1024 * 1024;
const JS = /\.[cm]?js$/;
const CONTRACT = "bla_bind_scope contract (bind-scope.json): public license record, kept";
const CHECK = "BLA_BIND_SCOPE_CHECK: public license gate from bla_bind_scope, kept; the program refuses to run outside its domains and dates";

/** The report detail for a bla_bind_scope file (contract, or entry with the check); undefined for other files. */
function bindScopeDetail(path: string, size: number): string | undefined {
  if (/(^|\.)bind-scope\.json$/.test(basename(path))) return CONTRACT;
  const check = JS.test(path) && size <= MAX_JS && readFileSync(path, "utf8").includes("function BLA_BIND_SCOPE_CHECK(");
  return check ? CHECK : undefined;
}

/** Scan `where` labels for a bla_bind_scope file. */
export const bindScopeWhere = (path: string, size: number): string[] => [bindScopeDetail(path, size)].filter((d) => d !== undefined).map((d) => `${path} (${d.split(":")[0]})`);

/** Sanitize report lines for a bla_bind_scope file; the file is still copied unchanged. */
export const bindScopeActions = (path: string, size: number): { kind: "copied"; path: string; detail: string }[] => [bindScopeDetail(path, size)].filter((d) => d !== undefined).map((detail) => ({ kind: "copied", path, detail }));
