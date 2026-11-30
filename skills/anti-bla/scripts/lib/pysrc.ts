// BLA's Python source shield (bla-agents dist/shields/formats/python.js, protectPythonSource) writes
// `[head, preamble, tail].join(eol + eol)` where the preamble runs from `import builtins as <alias>`
// to the bare `<probe>(0)` call, and the head (docstring / future imports) loses its trailing newlines.
// Undo: cut the preamble and join head and tail with one newline, the usual layout.
// shortcut: BLA drops the blank-line count after the head and at the end of the file, so a source that had
// blank lines there comes back with exactly one newline; byte-exact only for that common layout.

const START = /^import builtins as (\w+)\r?$/m;
const PROBE_DEF = /^def ((?:_\w+_)?probe_canary_honeypot(?:_[0-9a-z]{4})?)\(idx=0\):\r?$/m;
const TOP_NAME = /^(?:def |class )?(\w+)/gm;

/** The source with BLA's injected preamble cut, or undefined when it is not there or the customer code uses one of its names. */
export function cutPySourcePreamble(text: string): string | undefined {
  const start = START.exec(text);
  if (!start) return undefined;
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const head = text.slice(0, start.index);
  if (head && !head.endsWith(eol + eol)) return undefined;
  const probe = PROBE_DEF.exec(text.slice(start.index));
  if (!probe) return undefined;
  const call = `${eol}${probe[1]}(0)${eol}`;
  const callAt = text.indexOf(call, start.index);
  if (callAt < 0) return undefined;
  const end = callAt + call.length;
  const preamble = text.slice(start.index, end);
  const tail = text.slice(end).replace(/^(?:\r?\n)+/, "");
  // BLA draws every injected name fresh, so a tail naming one means BLA wove calls into it; keep the file.
  const names = new Set([start[1], ...[...preamble.matchAll(TOP_NAME)].map((m) => m[1])].filter((n): n is string => !!n && n !== "import"));
  for (const n of names) if (new RegExp(`\\b${n}\\b`).test(tail)) return undefined;
  const top = head.replace(/(?:\r?\n)+$/, "");
  if (!tail) return top ? top + eol : "";
  return top ? top + eol + tail : tail;
}
