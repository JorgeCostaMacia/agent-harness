# Code in the harness

Some parts of the harness ship code: the scripts that the hooks run, a helper that a skill calls. That code runs on every person's machine, inside their sessions, so it has to be small, dependency-free and tested.

## Rules

- **Node.js, no dependencies.** Plain `.mjs` with the standard library only: nothing to install, nothing to audit, and it runs the same on Windows, macOS and Linux. Run it with `node "${CLAUDE_PLUGIN_ROOT}/…"`.
- **Pure functions, a thin entry point.** The decisions live in exported functions that take plain values. The entry point only reads stdin, calls them and writes the result. The functions are what the tests call.
- **Tests next to the code**, as `<script>.test.mjs` with `node:test`. Every rule comes with the cases it must catch and the closest cases it must let through. Run them with `node --test "hooks/*/hooks/*.test.mjs"`, the command that CI runs.
- **A guard hook fails closed.** If the script itself breaks (bad input, an exception), it blocks the call and says why on stderr, with exit code 2. A call that the guard could not check must not run: an odd command is the one most likely to break the guard. The cost is that a bug in the guard blocks every call that it checks, until someone fixes it or turns the plugin off. A timeout and a missing `node` stay outside the script: Claude Code lets the call through in both cases.
- **Formatting:** 120 columns, single quotes, two-space indent, LF. No formatter checks it here; review does.

## Why

Code in a plugin runs without the person reading it first. No dependencies means no supply chain to trust, and tests are the only review a rule gets before it starts blocking or allowing real commands.

**Enforced by:** the `Test` workflow (`.github/workflows/test.yml`), which runs the tests of every plugin on each pull request to `main` or to a `release/<major>.x` branch and on each push to them, on Linux and Windows with Node 22, 24 and 26: every Node release that has support. A release leaves the matrix when its support ends. The `main` ruleset requires each of these jobs by name, so a change to the matrix changes the ruleset in the same step. macOS is not in CI: its hosted runners are scarce, so the code stays portable by review.
