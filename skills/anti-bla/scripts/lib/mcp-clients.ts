// The `rea mcp add --agent` ids of REA 6.10.1, keyed by the client name in the `rea setup --dry-run --json` report.
// REA sources these from add-mcp 2.6.1 (`rea-agents/dist/application/McpRegistrationCatalog.js`); update the map when REA adds a client.
// No agent is needed for the shim: it is a `rea` on PATH, for a shell and for any MCP client.

export const MCP_AGENTS: Record<string, string> = {
  amp: "amp",
  antigravity: "antigravity",
  claude_code: "claude-code",
  claude_desktop: "claude-desktop",
  cline_vscode: "cline",
  cline: "cline-cli",
  codex: "codex",
  copilot_cli: "github-copilot-cli",
  cursor: "cursor",
  droid: "factory-droid",
  fx: "fx",
  gemini_cli: "gemini-cli",
  goose: "goose",
  grok_build: "grok-build",
  hermes: "hermes",
  junie: "junie",
  kilo: "kilo-code",
  kimi: "kimi-code",
  kiro: "kiro-cli",
  mastracode: "mastracode",
  mcporter: "mcporter",
  opencode: "opencode",
  pi: "pi",
  vscode: "vscode",
  windsurf: "windsurf",
  zed: "zed",
};

/** The `--agent` id for a setup client name. An unknown name gets the old underscore-to-hyphen guess. */
export const mcpAgent = (client: string): string => MCP_AGENTS[client] ?? client.replaceAll("_", "-");
