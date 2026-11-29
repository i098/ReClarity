# V11: `RECLARITY=off`, the MCP proxy and `install.ts --remove`

The plan says: "Real REA only."

## What was run

- A fresh copy of `main` at `b32c6b5`, a new `HOME`, the shim from `install.ts` first on `PATH`, and the V4 build (sha256 `860a2a2a…`) as the subject.
- `RECLARITY=off rea analyze-javascript-application <target>`, next to the same command of the real `rea` with no shim on `PATH`. The bytes of the two outputs were compared.
- `rea setup --client claude_code --yes`, `install.ts` again (this wraps the registration), and two MCP probes of the same target: one with `RECLARITY` unset, one with `RECLARITY=off`.
- `install.ts --remove`, then `install.ts --check`.

## Result

| Step | Result |
| --- | --- |
| `RECLARITY=off rea …` | exit 0, 1 REA call, 59.8 s, 94,155,603 B, 0 lines of ReClarity |
| The same with the real REA | exit 0, 61.6 s, 94,155,603 B |
| Bytes of the two outputs | equal, sha256 `c5c6a21c13e26997…` |
| Target hash | equal before and after: `860a2a2ab19cf8aa…` |
| REA status of the output | 2 sources `limited` (`alias-selections`, `primitive-bytes`, `primitive-candidates`) |
| MCP, `RECLARITY` unset | 2 executions in the log of REA, 1 line of ReClarity on the server stderr, answer of REA `resource_constraint` (2,659 chars) |
| MCP, `RECLARITY=off` | 1 execution in the log of REA, 0 lines of ReClarity, the same answer of REA |
| `install.ts --remove` | exit 0, `mcp: claude_code restored`, `shim: <front>/rea removed`. The front folder is empty and `~/.config/reclarity` is gone |
| The registration after the removal | `{"command":"<node>","args":["<reabin>/rea","mcp"]}`, the original launcher |
| `which rea` with the front folder on `PATH` | the real `rea` of REA 6.10.1 |
| `install.ts --check` | exit 1, `shim: not installed` and `mcp: claude_code not wrapped` |

## Verdict

Pass. With `RECLARITY=off` the command line gives the real REA byte for byte, and the MCP proxy gives one execution and no line. `--remove` takes the shim and the wrap away, and the client registration is the launcher of REA again.

## Limit

- One subject. The bytes of the plain REA were measured once.
- The MCP answer is REA's own `resource_constraint` error in both settings, because the evidence of this target exceeds the response budget of the MCP channel (see V9). The count of executions and the line of ReClarity show the difference.
