// BLA 3.1.0 SQLite honey: five tables and one view with fixed names and fixed columns, three of the
// tables carrying a VIRTUAL generated column that calls the unknown function `enclave_unseal_payload`.
// A table is honey only when its name AND its full column list match BLA's, so a business table that
// happens to share a name is never dropped.
import { Database } from "bun:sqlite";
import { closeSync, openSync, readFileSync, readSync, writeFileSync } from "node:fs";

export const SQLITE_MAGIC = Buffer.from("SQLite format 3\0", "latin1");

const HONEY_TABLES: Record<string, string[][]> = {
  enclave_key_hierarchy: [["slot_id", "key_domain", "enclave_cid", "sealed_payload", "attestation_notice", "unsealed_preview"]],
  tpm2_attestation_ledger: [["quote_id", "pcr0_sha256", "monotonic_counter", "enclave_manifest", "verified_state"]],
  zero_trust_session_leases: [["lease_token", "tier_scope", "expires_epoch", "hardware_bound", "enclave_claim"]],
  canary_transport_redaction: [["canary_id", "canary_token", "ambiguous_transport_url", "conflicting_query_url", "policy_notice"]],
  // BLA 3.7.0 renamed the last column to remediation_note.
  system_diagnostic_log: [
    ["diag_id", "subsystem", "error_class", "system_code", "diagnostic_message", "remediation_rabbit_hole"],
    ["diag_id", "subsystem", "error_class", "system_code", "diagnostic_message", "remediation_note"],
  ],
};
const HONEY_VIEW = "v_enclave_active_topology";

export function isSqlite(path: string): boolean {
  const head = Buffer.alloc(SQLITE_MAGIC.length);
  const fd = openSync(path, "r");
  try {
    return readSync(fd, head, 0, head.length, 0) === head.length && head.equals(SQLITE_MAGIC);
  } finally {
    closeSync(fd);
  }
}

export interface SqliteHoney {
  tables: string[];
  view: boolean;
  /** Tables whose name has `enclave_` but that are not BLA's: kept, left to the analyst. */
  suspects: string[];
}

const quote = (id: string): string => `"${id.replaceAll('"', '""')}"`;

function findIn(db: Database): SqliteHoney {
  const names = db.query<{ name: string; type: string }, []>("SELECT name, type FROM sqlite_schema WHERE type IN ('table','view')").all();
  const tables: string[] = [];
  const suspects: string[] = [];
  for (const { name, type } of names) {
    if (type !== "table") continue;
    const want = HONEY_TABLES[name];
    const cols = db.query<{ name: string }, [string]>("SELECT name FROM pragma_table_xinfo(?)").all(name).map((c) => c.name);
    if (want?.some((w) => cols.length === w.length && cols.every((c, i) => c === w[i]))) tables.push(name);
    else if (name.includes("enclave_")) suspects.push(name);
  }
  const view = names.some((n) => n.type === "view" && n.name === HONEY_VIEW);
  return { tables, view, suspects };
}

export function findHoney(path: string): SqliteHoney {
  const db = new Database(path, { readonly: true });
  try {
    return findIn(db);
  } finally {
    db.close();
  }
}

/**
 * Drop the honey objects from the database at `path` (a copy) and compact it. Returns what was dropped.
 * BLA adds each honey object and each honey row in its own autocommit transaction, so the header's
 * file change counter grew by objects + rows and the schema cookie by objects. Writing those values
 * back restores the header BLA rewrote, so the clean copy can match the original byte for byte.
 */
export function dropHoney(path: string): SqliteHoney {
  const before = readFileSync(path).subarray(0, 100);
  const db = new Database(path);
  let objects = 0;
  let rows = 0;
  let honey: SqliteHoney;
  try {
    honey = findIn(db);
    if (!honey.tables.length && !honey.view) return honey;
    for (const t of honey.tables) rows += db.query<{ n: number }, []>(`SELECT count(*) AS n FROM ${quote(t)}`).get()?.n ?? 0;
    objects = honey.tables.length + (honey.view ? 1 : 0);
    db.run("PRAGMA journal_mode = DELETE");
    if (honey.view) db.run(`DROP VIEW ${quote(HONEY_VIEW)}`);
    for (const t of honey.tables) db.run(`DROP TABLE ${quote(t)}`);
    db.run("VACUUM");
  } finally {
    db.close();
  }
  // BLA 3.8.0 and earlier autocommitted every honey object and every honey row, so the change counter
  // grew by objects + rows; BLA 3.9.0 wraps the whole decoration in one transaction (delta 1). A
  // single-transaction file is never as large as objects + rows, so the larger delta is the old shape.
  const counter = before.readUInt32BE(24) - (before.readUInt32BE(24) >= objects + rows ? objects + rows : 1);
  const cookie = before.readUInt32BE(40) - objects;
  if (counter >= 0 && cookie >= 0) {
    const out = readFileSync(path);
    out.writeUInt32BE(counter, 24);
    out.writeUInt32BE(cookie, 40);
    out.writeUInt32BE(counter, 92); // version-valid-for tracks the change counter
    writeFileSync(path, out);
  }
  return honey;
}
