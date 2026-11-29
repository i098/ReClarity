# What it does

The README, section [BLA de-obfuscation: what it does](../README.md#bla-de-obfuscation-what-it-does), lists what ReClarity does. This page lists the skills.

## Skills

| Skill | Use it when |
| --- | --- |
| [`anti-bla`](../skills/anti-bla/SKILL.md) | A REA run hits a capacity error, shows enclave or attestation words, or the target has BLA config files. It runs REA on the target, and `decide.ts` judges the result. REA reads a clean copy only for a `hardened` verdict. |
| [`untrusted-repo-read`](../skills/untrusted-repo-read/SKILL.md) | A repository you must read carries text that gives orders to an AI (planted instructions, forged chat turns). It writes a view copy where those spans are markers. It never hides code and never touches safeguards. |
| [`setup-clarity`](../skills/setup-clarity/SKILL.md) | Optional, by choice: you want an agent to stop when a target tries to make it obey text. The `rea` shim sees REA calls only. Its opt-in hooks do a job that the shim does not do: `fence` flags planted text in the result of any tool, `guard` blocks a write into a target and a raw run of a target, and `session` puts the rules in context at session start. They do not start ReClarity. |
