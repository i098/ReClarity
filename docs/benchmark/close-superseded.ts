#!/usr/bin/env bun
// Closes the bot's BLA issues and PRs that a newer BLA version replaces, and deletes their branches.
//   bun docs/benchmark/close-superseded.ts <version> <newer issue> <newer PR> [--dry-run]
// bla-newest.yml runs it after it opens the issue and PR for <version>. An item stays open when a person
// commented on it or (for a PR) pushed a commit, so unique work is never closed.
import { $ } from "bun";
import { isNew } from "./check-new.ts";

export interface Item {
  number: number;
  title: string;
  author: { login: string };
  comments: { author: { login: string } }[];
  /** PRs only. */
  headRefName?: string;
  commits?: { authors: { login: string }[] }[];
}

const DEFAULT_BOT_LOGINS = ["github-actions[bot]", "app/github-actions", "github-actions"];

export function botLogins(appSlug: string | undefined = process.env.BOT_APP_SLUG): string[] {
  const slug = appSlug?.trim().replace(/\[bot\]$/, "").replace(/^app\//, "");
  if (!slug) return DEFAULT_BOT_LOGINS;
  return [...new Set([...DEFAULT_BOT_LOGINS, `${slug}[bot]`, `app/${slug}`, slug])];
}

export const isBot = (login: string, logins: readonly string[] = botLogins()): boolean => logins.includes(login);

export function superseded(items: Item[], version: string, logins: readonly string[] = botLogins()): Item[] {
  return items.filter((it) => {
    const v = /^BLA (\d+(?:\.\d+)*): /.exec(it.title)?.[1];
    if (!v || !isNew(v, version) || !isBot(it.author.login, logins)) return false;
    if (it.comments.some((c) => !isBot(c.author.login, logins))) return false;
    if (it.headRefName !== undefined && !it.headRefName.startsWith("auto/bla-")) return false;
    return (it.commits ?? []).every((c) => c.authors.every((a) => isBot(a.login, logins)));
  });
}

if (import.meta.main) {
  const [version, issue, pr] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const dry = process.argv.includes("--dry-run");
  if (!version || !issue || !pr) throw new Error("usage: close-superseded.ts <version> <newer issue> <newer PR> [--dry-run]");
  // 40 PRs with their commits' authors stays under GitHub's GraphQL node limit; 50 already exceeds it.
  const list = async (kind: "issue" | "pr", fields: string) =>
    JSON.parse(await $`gh ${kind} list --state open --search ${"BLA in:title"} --limit 40 --json ${fields}`.text()) as Item[];
  const logins = botLogins(process.env.BOT_APP_SLUG);
  const note = (what: string) => `Superseded by BLA ${version}: ${what}. Closed automatically by bla-newest.yml.`;
  for (const it of superseded(await list("pr", "number,title,author,comments,headRefName,commits"), version, logins)) {
    console.log(`close PR #${it.number} and delete ${it.headRefName}`);
    if (!dry) await $`gh pr close ${it.number} --delete-branch --comment ${note(pr)}`;
  }
  for (const it of superseded(await list("issue", "number,title,author,comments"), version, logins)) {
    console.log(`close issue #${it.number}`);
    if (!dry) await $`gh issue close ${it.number} --reason ${"not planned"} --comment ${note(issue)}`;
  }
}
