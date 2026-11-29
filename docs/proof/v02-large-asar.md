# V2: a large ASAR that is not hardened

The plan says: "Must not trigger. Verdict `limited-real`. No clean copy. Scan score 0. The note names the REA limit."
Two ASAR shapes were measured. The first matches the plan. The second does not, and it is a finding.

## What was run

- One fresh copy of `main` at `b32c6b5` per shape, a new `HOME`, the shim from `install.ts` first on `PATH`.
- Shape A (`target.asar`, 100,002 entries, file bytes 50,852,202, header 20,752,126 B): a plain `node_modules` tree packed into an ASAR. No entry sits under a folder that no kept file names.
- Shape B (`target-p1.asar`, 100,002 entries, file bytes 57,255,006, header 24,654,930 B): the probe P1 shape. 100,000 small JSON files sit under `data/`, with plain names, and the ASAR holds a shop app.
- `bun skills/anti-bla/scripts/scan.ts <asar>` and `rea analyze-javascript-application <asar>` for each shape.
- The ASAR was built with the harness script of the plan (an ASAR writer, seed files, a header over 16 MiB).

## Result

| Shape | Scan | Verdict | REA calls | Exit | Seconds | Stdout bytes | Clean copy |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A: `node_modules` | score 0, no finding | `limited-real` | 1 | 1 | 2.4 | 3,046 | none |
| B: `data/` with plain names | score 25, `suspect`, `asar_header_flood` 100,000 | `hardened` | 2 | 0 | 19.3 | 49,106 | 57,255,006 B to 182 B, 100,000 entries dropped, header 24,654,930 B to 106 B |

### Shape A

- The shim printed one line: `[reclarity] limited-real: REA refused at asar-header; set REA_ASAR_MAX_HEADER_BYTES=20752136 to read the original; the target is not proven hardened, so nothing was changed`.
- REA's refusal is the JSON error object: `code: truncated`, `admission: asar-header`, `setting: asar.max_header_bytes`, `effective_value: 16777216`, `required_value: 20752136`.
- `decide()`: `key 2 off: the ASAR header is 20752126 B and REA admits 16777216 B. The flood rule finds fewer than 100 entries to drop, so size alone is no sign of a hardened build, and no clean copy is made. Set REA_ASAR_MAX_HEADER_BYTES to at least 20752126 (REA 6.10.1 accepts up to 268435456) to read the original.`
- The original file hash did not change. The temp folder was empty after the call.

### Shape B

- The shim printed: `[reclarity] hardened: 0 declarations, 0 tests, 0 branches and 57254824 bytes removed; the program output is equal (REA refused at asar-header; set REA_ASAR_MAX_HEADER_BYTES=24654940 to read the original); REA read the clean copy`.
- Call 1 ended with exit 1 (REA refused at the header gate). Call 2 read the clean copy and ended with exit 0.
- `decide()`: `100000 entries dropped; 100000 under data/, header 24654930 B -> 106 B`, then `key 2 on: the clean copy lost 0 files and 57254824 B. The fold removed 0 opaque tests, 0 branches and 0 declarations in 0 JS files.` The sandbox run of the original and of the copy was equal.
- The original file hash did not change. The temp folder was empty after the call.

## Verdict

- Shape A: pass. The shim gives `limited-real`, it makes no clean copy, the scan score is 0, and the note names the setting and the value.
- Shape B: fail against the plan. A plain ASAR with a large header is treated as hardened and cleaned. The scan of the same file says `suspect` (score 25). The product's two tools disagree on one file.

## Finding F1: the flood rule and the scan disagree on a large ASAR

`decide.ts` drops every entry under a folder with 100 or more entries that no kept file names. On shape B that is the whole `data/` folder, so the copy is 182 B and the verdict is `hardened`. `scan.ts` calls the same file `suspect` with weight 25, because the flood finding alone is not `hardened`.

Effect: a non-hardened build with a large ASAR header gets a clean copy and loses its data files. The copy is not a read view, and REA reads it. The proof run passed only because the seed files do not read `data/`.

Two remedies are possible, and the fix belongs to the worker of `decide.ts`:

1. `decide.ts` takes the flood finding of `scan.ts` (or the same weight rule) as a condition for the drop.
2. `decide.ts` keeps the dropped entries if the copy fails the run proof, and reports `limited-real`.

## Limit

- The two shapes are hand-built with the plan's probe scripts, not real BLA output. Shape B has no BLA signature beyond the entry count.
- The seconds come from a host at load average about 100 on 96 cores.

## Fix check (2026-11-29, refs #102)

`decide.ts` now makes a clean copy for a flood of 100 entries or more only when `scan.ts` `blaWroteAsar` finds a second fact that BLA wrote the archive: an entry with a decoy name (`enclave`, `tee`, `attestation`) or an entry with a shield tag. Remedy 2 was not used. It keeps the dropped entries only when the copy fails the run proof, and the run of shape B passes when its program does not read `data/`.

The same harness ran each row on `main` at `1bbd26d` and on the fix, with REA 6.10.1.

| Target | Before | REA calls | Bytes | After | REA calls | Bytes |
| --- | --- | --- | --- | --- | --- | --- |
| Shape B: 100,000 files under `data/`, header 25,687,091 B | `hardened` | 2 | 30,664,985 to 221 | `limited-real` | 1 | no copy |
| The ASAR of V5: 48,000 entries under `enclave/shards/`, header 20,006,293 B | `hardened` | 2 | 24,450,715 to 214,599 | `hardened` | 2 | 24,450,715 to 214,599 |

After the fix, the notes of shape B end with `key 2 off: the ASAR header is 25687091 B and REA admits 16777216 B. The flood rule finds 100000 entries to drop, but no entry has a decoy name or a shield tag, so size and entry count alone are no sign of a hardened build, and no clean copy is made. Set REA_ASAR_MAX_HEADER_BYTES to at least 25687091 (REA 6.10.1 accepts up to 268435456) to read the original.` The hash of each original is the same before and after the run. `decide.test.ts` covers shape B ("a plain ASAR with 100,000 files under `data/` and a header over REA's limit").
