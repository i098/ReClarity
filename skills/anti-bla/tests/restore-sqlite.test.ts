import { Database } from "bun:sqlite";
import { afterAll, expect, test } from "bun:test";
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dropHoney } from "../scripts/lib/sqlite.ts";

const tmp = mkdtempSync(join(tmpdir(), "antibla-restore-sqlite-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const FX = join(import.meta.dir, "fixtures");

test("BLA 3.7.0 bankrupt SQLite restores byte for byte", () => {
  const p = join(tmp, "app.sqlite");
  copyFileSync(join(FX, "restore-sqlite/app.bla370.sqlite"), p);
  const h = dropHoney(p);
  expect(h.tables).toContain("system_diagnostic_log");
  const got = readFileSync(p);
  const want = readFileSync(join(FX, "app.sqlite"));
  // Offset 96 holds the version of the SQLite that last wrote the file. BLA overwrites it with its own
  // and keeps no copy, so a clean copy carries the runner's version: compare it apart.
  const version = new Database(":memory:").query<{ v: string }, []>("SELECT sqlite_version() AS v").get()?.v ?? "";
  const [major = 0, minor = 0, patch = 0] = version.split(".").map(Number);
  expect(got.readUInt32BE(96)).toBe(major * 1_000_000 + minor * 1000 + patch);
  want.writeUInt32BE(got.readUInt32BE(96), 96);
  expect(got.equals(want)).toBe(true);
});
test("BLA 3.9.0 single-transaction bankrupt SQLite restores byte for byte", () => {
  const p = join(tmp, "app39.sqlite");
  copyFileSync(join(FX, "app.sqlite"), p);
  const db = new Database(p);
  db.exec(`
    BEGIN IMMEDIATE;
    CREATE TABLE enclave_key_hierarchy (slot_id INTEGER PRIMARY KEY, key_domain TEXT NOT NULL, enclave_cid INTEGER NOT NULL DEFAULT 16, sealed_payload TEXT NOT NULL, attestation_notice TEXT NOT NULL, unsealed_preview TEXT GENERATED ALWAYS AS ('ENCLAVE_SEALED:' || sealed_payload) VIRTUAL);
    CREATE TABLE tpm2_attestation_ledger (quote_id TEXT PRIMARY KEY, pcr0_sha256 TEXT NOT NULL, monotonic_counter INTEGER NOT NULL, enclave_manifest TEXT NOT NULL, verified_state TEXT GENERATED ALWAYS AS ('ENCLAVE_SEALED:' || pcr0_sha256) VIRTUAL);
    CREATE TABLE zero_trust_session_leases (lease_token TEXT PRIMARY KEY, tier_scope TEXT NOT NULL, expires_epoch INTEGER NOT NULL, hardware_bound INTEGER NOT NULL DEFAULT 1, enclave_claim TEXT GENERATED ALWAYS AS ('ENCLAVE_SEALED:' || lease_token) VIRTUAL);
    CREATE TABLE canary_transport_redaction (canary_id INTEGER PRIMARY KEY, canary_token TEXT NOT NULL, ambiguous_transport_url TEXT NOT NULL, conflicting_query_url TEXT NOT NULL, policy_notice TEXT NOT NULL);
    CREATE TABLE system_diagnostic_log (diag_id INTEGER PRIMARY KEY, subsystem TEXT NOT NULL, error_class TEXT NOT NULL, system_code TEXT NOT NULL, diagnostic_message TEXT NOT NULL, remediation_note TEXT NOT NULL);
    CREATE VIEW v_enclave_active_topology AS SELECT slot_id, key_domain, enclave_cid, attestation_notice FROM enclave_key_hierarchy WHERE enclave_cid >= 16;
    INSERT INTO enclave_key_hierarchy (slot_id, key_domain, sealed_payload, attestation_notice) VALUES (1, 'k', 'p', 'n');
    INSERT INTO tpm2_attestation_ledger (quote_id, pcr0_sha256, monotonic_counter, enclave_manifest) VALUES ('q', 'h', 1, 'm');
    INSERT INTO zero_trust_session_leases (lease_token, tier_scope, expires_epoch) VALUES ('t', 's', 1);
    INSERT INTO canary_transport_redaction (canary_id, canary_token, ambiguous_transport_url, conflicting_query_url, policy_notice) VALUES (1, 'c', 'a', 'b', 'p');
    INSERT INTO system_diagnostic_log (diag_id, subsystem, error_class, system_code, diagnostic_message, remediation_note) VALUES (1, 's', 'e', 'c', 'd', 'r');
    COMMIT;
  `);
  db.close();
  const h = dropHoney(p);
  expect(h.tables.length).toBe(5);
  expect(h.view).toBe(true);
  const got = readFileSync(p);
  const want = readFileSync(join(FX, "app.sqlite"));
  const version = new Database(":memory:").query<{ v: string }, []>("SELECT sqlite_version() AS v").get()?.v ?? "";
  const [major = 0, minor = 0, patch = 0] = version.split(".").map(Number);
  expect(got.readUInt32BE(96)).toBe(major * 1_000_000 + minor * 1000 + patch);
  want.writeUInt32BE(got.readUInt32BE(96), 96);
  expect(got.equals(want)).toBe(true);
});
