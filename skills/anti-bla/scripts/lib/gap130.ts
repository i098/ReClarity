import type { Sentinel } from "./fuses.ts";

// Electron V1 fuse order and the state Electron ships with ('1' on, '0' off).
const FUSES: [name: string, dflt: string][] = [
  ["RunAsNode", "1"],
  ["EnableCookieEncryption", "0"],
  ["EnableNodeOptionsEnvironmentVariable", "1"],
  ["EnableNodeCliInspectArguments", "1"],
  ["EnableEmbeddedAsarIntegrityValidation", "0"],
  ["OnlyLoadAppFromAsar", "0"],
  ["LoadBrowserProcessSpecificV8Snapshot", "0"],
  ["GrantFileProtocolExtraPrivileges", "1"],
];
const STATE: Record<string, string> = { "0": "disabled", "1": "enabled", r: "removed" };

/** Fuses of the real (non-decoy) wire that differ from Electron's default, as `Name=state`. The clean keeps them: they change behavior. */
export function hardenedFuses(sentinels: Sentinel[]): string[] {
  const real = sentinels.filter((s) => !s.decoy);
  if (real.length !== 1) return [];
  const wire = real[0]?.wire ?? "";
  return FUSES.flatMap(([name, dflt], i) => {
    const b = wire[i];
    return b === undefined || b === dflt ? [] : [`${name}=${STATE[b] ?? `0x${b.charCodeAt(0).toString(16)}`}`];
  });
}
