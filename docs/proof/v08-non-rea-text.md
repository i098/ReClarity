# V8: text that is not a REA call, and a target that holds a limit record

The plan says: "Nothing fires." The subject has two parts:
- a tool result with `FAIL budget exceeded` in a test log;
- a clean program that holds a copy of REA's own limit record as a string.

## What was run

- A fresh copy of `main` at `b32c6b5`, a new `HOME`, the shim from `install.ts` first on `PATH`.
- `rea --version` as a command that the shim does not wrap.
- The opt-in hooks of `skills/setup-clarity` (`hooks/install.ts --target <folder> --agent claude --project <project>`), which write `.claude/hooks/reclarity/` and `.claude/settings.json`.
- The fence hook with two tool results on stdin:
  - `FAIL budget exceeded: the request was conservatively bounded by the provider`;
  - a BLA bait text, as a control.
- A target that is the plain shop seed with three strings of REA added to `src/lib.js`: the toon limit record, the JSON error object of the ASAR gate, and the `FAIL budget exceeded` line. The program still runs and prints `no electron`.

## Result

| Check | Result |
| --- | --- |
| Agent settings after `install.ts` | no `~/.claude`, no `~/.omp`, no `settings.json`, no `hooks.json`. The state file is `~/.config/reclarity/install.json` |
| The word `reclarity` in the new `HOME` | one file: `~/.bun/install/cache/@t@/*.pile`, a packed copy of the skill made by the harness `bun install`. It is not a settings file and it holds no hook |
| `rea --version` | exit 0, 7 B, 1 REA call, no line of ReClarity |
| Fence hook, `FAIL budget exceeded` | exit 0, 0 B of stdout |
| Fence hook, control (BLA bait) | exit 0, 822 B `additionalContext`, one line in `.reclarity/hooks.jsonl` |
| Target with the limit record, through the shim | verdict `clear`, 1 REA call, exit 0, 12.7 s, 1,107,636 B, 2 sources `complete`, no line, folder hash equal before and after |

The control shows that the fence hook is wired. It reacts to bait text of a target, and not to a test log or to a copy of a limit record.

## Verdict

Pass. Nothing fires for text that is not a REA call, and nothing fires for a target that holds REA's own limit record. The trigger reads the result of REA, not the text of the target.

## Limit

- The hook path is opt-in. A user who does not run `hooks/install.ts` has no hook at all, and this proof covers that state too.
- The fence hook reads one tool result of up to 4 MB. A larger result is read as its head.
