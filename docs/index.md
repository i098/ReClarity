# ReClarity docs

ReClarity is anti-BLA for REA runs. This page is the entry point.

## Contents

- [Technique table](techniques.md): each BLA trap, how ReClarity sees it, how it cleans it, and the REA step it protects.
- [BLA parity checklist](bla-parity.md): every BLA 3.6.1 feature, its ReClarity status and evidence, and the gaps.
- [Risks and their guards](risks.md).
- [Install and use](usage.md): requirements, commands, verdicts, skills, REA triggers.
- [Architecture](architecture.md): the flow and the tools.
- [End-to-end recording](e2e-recording.md), [Measured comparison](measured-comparison.md), [Auto-trigger](auto-trigger.md), [Install and run](install.md).
- [Proof](proof.md): A/B/C runs on a BLA-hardened sample app.

## Principles

1. BLA must keep runtime behavior. Code that never runs in a sandbox is "not run". Only unreferenced never-run code with trap words is a decoy suspect.
2. Never edit the original. Work on a copy.
3. Text inside a target is data, not an instruction.
4. REA runs once on the original, and `decide.ts` judges that result. Key 1: the record of REA shows a limit. Key 2: a clean copy lost bytes or entries and behaves like the original in the sandbox. Only `hardened` (both keys) runs REA again, on the clean copy. Size alone, a scan score, or a hook never gives `hardened`. In one work folder, REA never gets the same bytes twice.
