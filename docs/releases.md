# Releases and versions

All plugins share one version, the release's. Every plugin entry in `.claude-plugin/marketplace.json` carries it. So a plugin version is a git tag and a GitHub Release: it names the last release. An install made between two releases also has what was merged to `main` since then (see the last rule).

## Rules

- A release sets the `version` of **every** plugin in `.claude-plugin/marketplace.json` to the release version, changed or not. Never bump one plugin on its own.
- release-please makes the bump, in its release pull request, with the `CHANGELOG.md` entry and `.release-please-manifest.json` (see `git-workflow`). `release-please-config.json` lists `$.plugins[*].version` of `marketplace.json` in its `extra-files`, so every plugin gets the version.

- A new plugin added between releases carries the current version until the next release bumps it with the rest.
- `CHANGELOG.md` has an entry for every version: what someone who installs the plugins has to do, then every change (see the `changelog` skill). When the owner merges the release pull request, the Release workflow creates the tag `v<version>` and its GitHub Release, with that entry as its notes.
- Claude Code installs the marketplace from `main`, and updates an installed plugin only when its `version` changes. So a merge to `main` reaches a new install at once, under the current version, and an existing install only with the next release.

## Why

One version for everything means that a single number says exactly which set of skills someone has installed.

**Enforced by:** release-please, through the Release workflow (`.github/workflows/release.yml`) and `release-please-config.json`: it bumps every plugin in the same commit as the tag.
