// BLA's load-time sidecar checks in a Python entry (BLA 3.6.1 `harden --sidecar-entangle`, when the project has no JS entry; issue #124).
//   preamble   `try:` ... hash the sibling files, compare with `_sc_expected_<tag>`, raise RuntimeError("integrity binding mismatch") ... `except ...:`
//   loader     `def _install<Format>SidecarLoaderHook_<tag>():` ... hash the siblings named in a note planted in a sibling ...
//              `try:\n    _install<Format>SidecarLoaderHook_<tag>()\nfinally:\n    del _install<Format>SidecarLoaderHook_<tag>`
// Both only raise; nothing reads what they compute (`_verify_sibling_digest_<tag>` keeps its `= 0` line). The cut removes the blocks.

const MISMATCH = "integrity binding mismatch";
const HOOK = /^(?:def |try:\r?\n {4})_install\w+SidecarLoaderHook_[0-9a-f]+\(\)/;

/** Split `src` into top-level blocks: a line with no indent starts one; `except`, `finally`, `else` and `elif` join the block before. */
function blocks(src: string): string[] {
  const out: string[] = [];
  for (const line of src.split(/(?<=\n)/)) {
    const top = line.length > 0 && !/^[\s#]/.test(line) && !/^(?:except\b|finally:|else:|elif\b)/.test(line);
    if (top || out.length === 0) out.push(line);
    else out[out.length - 1] += line;
  }
  return out;
}

/** True for a block that is one of BLA's Python sidecar checks. */
function isSidecarCheck(b: string): boolean {
  if (HOOK.test(b)) return true;
  return /^try:\r?\n/.test(b) && b.includes(MISMATCH) && /\b_sc_expected_[0-9a-f]+ = "[0-9a-f]{64}"/.test(b);
}

/** Cut BLA's Python sidecar checks from `src`; `cut` counts the blocks removed. */
export function cutPySidecar(src: string): { code: string; cut: number } {
  const all = blocks(src);
  const kept = all.filter((b) => !isSidecarCheck(b));
  return { code: kept.join(""), cut: all.length - kept.length };
}
