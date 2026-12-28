# Contributing

Thank you for helping. Set up the project with [setup.md](setup.md).

## Build and test

```bash
bun install
bun run test
bun run typecheck
```

`bun run test` runs only the tests your change touches; use `bun run test:all` for the full suite. Run both checks before you open a PR. Add a test only for algorithm logic, boundary I/O or an integration flow.

CI also runs a `guards` job that stops pull requests on new faults from three tools: `bunx fallow audit --base origin/main` (dead code, complexity, and duplication), `ratchet check --ci --base origin/main` (rules in `.ratchet/checks.yaml`, such as skipped tests and type suppressions), and `sentrux gate .` (structural regression against `.sentrux/baseline.json`). Guard tool versions and SHA-256 checksums live in `.github/ci-tools.json`; update them with `bun scripts/ci-tools.ts bump`. For an intended structural change, re-save the baseline with `sentrux gate --save .` and explain why in the PR. CI also runs `bunx fallow mutation --base origin/main --min-score 70` as a warn-only check on changed TypeScript code.

CI also runs a `sandbox-nix` job: `scripts/sandbox-nix` runs every test file that uses the bwrap sandbox inside the NixOS image, where `/bin/sh`, `node`, `python3` and `bwrap` come from the Nix store. There `ANTI_BLA_REQUIRE_SANDBOX=1` makes a sandbox that cannot start fail the job instead of skipping those tests. On a Nix host you can run `scripts/sandbox-nix` yourself.

## Branch and PR flow

1. Fork the repository and branch from `main`.
2. Keep one topic per PR.
3. Fill in the PR template. Link the issue with `Closes #N`.
4. Wait for review. Do not force-push after a review starts.

## Commit rule

Every commit message and every PR title follows [Conventional Commits](https://www.conventionalcommits.org): `type(scope): imperative summary`.

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
Mark a breaking change with `!` or a `BREAKING CHANGE:` footer.

Example: `fix(anti-bla): guard the sanitize step on empty input`.

## Conduct

You agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
