// The one path rule of the three skills: which places a path reaches when the system follows it. sanitize.ts and
// untrusted-repo-read/isolate.ts check an output folder with it; setup-clarity's hooks check a write with it.
// No dependencies: setup-clarity's installer copies this file beside the hooks in a project.
import { type BigIntStats, existsSync, lstatSync, mkdirSync, readlinkSync, realpathSync, rmdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, parse, resolve, sep } from "node:path";

const OUTSIDE_REFUSAL = "refusing: output must be outside the target and not contain it";

/** `p` with its symlinks resolved. A path that is not there yet keeps its missing end as written. */
const realish = (p: string): string => (existsSync(p) ? realpathSync(p) : join(realish(dirname(p)), basename(p)));

/** True when `p` is `dir` or in it. `join` ends a folder in one separator, also `/`, so a name that only starts like `dir` is another folder. */
const within = (p: string, dir: string): boolean => join(p, sep).startsWith(join(dir, sep));

/** Linux follows at most 40 links in one path and macOS 32: a path that needs more cannot be used, so the walk counts it as a hit. */
const MAX_LINKS = 40;

/**
 * `place` as lstat (or the `stat` given) sees it, or undefined when it is not there yet: such a name stays as written, as in
 * `realish`. Any other error stops the check, since the place may be a link that could not be read.
 */
function look(place: string, stat = lstatSync): BigIntStats | undefined {
  try {
    return stat(place, { bigint: true });
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") return undefined;
    throw e;
  }
}

/** A place to find on a walk: by device and inode, or by its real name while it is not there yet. */
interface Mark {
  ids: BigIntStats[];
  name: string;
}

/**
 * True when the walk to `p` meets `mark`. Links are followed one at a time, as the system does, so a link in the place that
 * the walk reaches through it counts even when it leads out again. Places are compared by device and inode, not by name: on a
 * case-insensitive volume (the macOS default) `Repo` is `repo`, and on a case-sensitive one they stay two folders. A link at
 * the end of `p` is followed only when `followLast` is set, as `open` and `mkdir` do and `unlink` does not.
 */
function meets(p: string, mark: Mark, followLast: boolean): boolean {
  const names: string[] = [];
  // An absolute path, or absolute link text, starts again at its own root: `/`, a drive such as `C:\` or a share.
  const take = (path: string) => {
    const { root } = parse(path);
    names.push(...path.slice(root.length).split(sep).reverse());
    if (root) names.push(root);
  };
  take(p);
  let at = "";
  for (let links = 0; names.length; ) {
    const name = names.pop()!;
    const next = isAbsolute(name) ? name : join(at, name);
    const s = look(next);
    if (s ? mark.ids.some((t) => s.dev === t.dev && s.ino === t.ino) : next === mark.name) return true;
    if (s?.isSymbolicLink() && (followLast || names.length)) {
      if (++links > MAX_LINKS) return true;
      take(readlinkSync(next));
      continue;
    }
    at = next;
  }
  return false;
}

/** True when the walk to the absolute path `p`, its last link followed, meets the existing folder `dir` itself. */
export const through = (p: string, dir: string): boolean => meets(p, { ids: [lstatSync(dir, { bigint: true })], name: dir }, true);

/**
 * True when the walk to the absolute path `p` meets `target`, a link at its end not followed: a write there may change the
 * target. Fold `..` in `p` first, as a tool that is given the path does. A target that is a link counts as the link and as the place it leads to; one that is not there yet counts by name.
 */
export function reaches(p: string, target: string): boolean {
  const ids = [look(target), look(target, statSync)].filter((s) => s !== undefined);
  return meets(p, { ids, name: realish(target) }, false);
}

/** Return the first folder made, so a caller that only needed a probe can undo it before scanning. */
function makeCheckedOutput(o: string, homeRefusal: string): string | undefined {
  // Make the folder first so the system decides whether even a missing home has this name, including case aliases.
  const made = mkdirSync(o, { recursive: true });
  try {
    const path = homedir();
    const home = look(path, statSync);
    const out = statSync(o, { bigint: true });
    if (home && home.dev === out.dev && home.ino === out.ino) throw new Error(homeRefusal);
    // A copy can create a missing home. Walk even a dangling link, without folding `..` across a link first.
    if (meets(isAbsolute(path) ? path : `${process.cwd()}${sep}${path}`, { ids: [out], name: o }, true)) throw new Error("refusing: output must not contain the home folder");
    return made;
  } catch (e) {
    removeMadeFolders(o, made);
    throw e;
  }
}

export function removeMadeFolders(o: string, made: string | undefined): void {
  // Stop at a replaced parent: even an empty folder beneath it may now belong to someone else.
  for (let d = o; made !== undefined && within(d, made) && realpathSync(d) === d; d = dirname(d)) rmdirSync(d);
}

/**
 * The real output folder for the real target `t`, made, or an error that says why it is refused: it is in the target, holds
 * it or is reached through it, or it is the home folder or holds it (`homeRefusal`). With `refuseRoot`, `/` gets `homeRefusal` too.
 * `made` is the first folder the check made, for `removeMadeFolders`.
 */
export function checkOutput(t: string, out: string, homeRefusal: string, refuseRoot = false): { o: string; made: string | undefined } {
  // Do not resolve the caller's link again for the copy: it could point elsewhere by then.
  const o = realish(resolve(out));
  if (refuseRoot && o === sep) throw new Error(homeRefusal);
  if (within(o, t) || within(t, o) || through(resolve(out), t)) throw new Error(OUTSIDE_REFUSAL);
  return { o, made: makeCheckedOutput(o, homeRefusal) };
}
