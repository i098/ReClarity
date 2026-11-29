# V9: an MCP client calls `analyze_javascript_application`

The plan says: "Same verdicts as V1, V2, V4."

## What was run

- A fresh copy of `main` at `b32c6b5`, a new `HOME`, the shim from `install.ts` first on `PATH`.
- `rea setup --client claude_code --yes` registered REA for Claude Code: exit 0, `status: ready`, actions `configured_claude_code` and `installed_skill`.
- `bun skills/anti-bla/scripts/install.ts`: `shim: <front>/rea (first on PATH)` and `mcp: claude_code wrapped`. The launcher in `~/.claude.json` is `bun …/scripts/mcp-proxy.ts -- node …/rea mcp`. The proxy is the MCP server of the client.
- One stdio MCP client of the harness then ran `initialize`, `tools/list` (263 tools, `analyze_javascript_application` present) and one `tools/call` with `input_path` of the target. The server was killed after the answer.
- The four targets are the subjects of V1 (the plain seed), V2a (the `node_modules` ASAR), V2b (the `data/` ASAR) and V4 (the hardened folder). `decide()` ran offline on the recorded bytes, with the same work folder.

## Result

| Target | Line of ReClarity on the server stderr | REA executions | Client answer: error flag, chars |
| --- | --- | --- | --- |
| plain seed | none | 1 | `isError` null, 1,616,547 chars, structured, REA evidence JSON of the 2 sources |
| `target.asar` (V2a) | `limited-real: REA refused at asar-header; set REA_ASAR_MAX_HEADER_BYTES=20752136 to read the original; the target is not proven hardened, so nothing was changed` | 1 | `isError` true, 3,258 chars: `{"error":{"code":"truncated","admission":"asar-header",…}}` |
| `target-p1.asar` (V2b) | `hardened: 0 declarations, 0 tests, 0 branches and 57254824 bytes removed; the program output is equal (REA refused at asar-header; …); REA read the clean copy` | 2 | `isError` null, 81,865 chars, structured, REA evidence JSON |
| hardened folder (V4) | `hardened: 461 declarations, 267 tests, 420 branches and 449933 bytes removed; the program output is equal (REA hit a capacity limit); REA read the clean copy` | 2 | `isError` true, 2,659 chars: `{"error":{"code":"resource_constraint",…}}` |

- Seconds of the four calls: 47.1, 18.2, 16.9 and 73.2.
- The tool ran `analyze_javascript_application` in a server with `serverInfo` `{"name":"rea","version":"6.10.1"}`.
- The temp folder of the shim was empty after each call.

## Verdict

Pass. The MCP path gives the same verdicts as the command line: `clear` for the plain seed, `limited-real` for V2a, and `hardened` for V2b and V4. The `hardened` verdict runs REA a second time on the copy, and the `limited-real` verdict relays the first answer.

## Limit: the MCP answer of the hardened folder is REA's own error

For the hardened folder, call 2 read the copy and gave 64,795,383 B of toon on the command line. On the MCP channel the client got 2,659 chars: `{"error":{"code":"resource_constraint","message":"The operation completed, but its complete MCP response exceeds the …"}}`. That error comes from REA, not from the judge. The stdio channel of MCP has a response budget that the 64 MB answer exceeds, and the proxy cannot change that.

The same stands for V2b: the client of 81,865 chars is the evidence JSON of a 57 MB file, which the fold cut to 182 B.

## Limit

- The client is the harness probe, not Claude Code itself. It speaks the same JSON-RPC messages as the registered launcher.
- One call per target.
- `rea setup` also writes REA's own skill folder `~/.claude/skills/reverse-engineer-anything` and the backup `~/.claude.json.rea.backup`. This proof does not run an agent with those files.
