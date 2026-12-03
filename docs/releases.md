# Releases and versions

All plugins share one version, the release's. Every plugin entry in `.claude-plugin/marketplace.json` carries it. So a plugin version is a git tag and a GitHub Release, and any installed skill traces back to the exact commit.

## Rules

- A release sets the `version` of **every** plugin in `.claude-plugin/marketplace.json` to the release version, changed or not. Never bump one plugin on its own.
- The bump happens on the `release/<version>` branch from `main`, in one commit with the `CHANGELOG.md` entry, in a pull request titled `chore(release): prepare v<version>` (see `git-workflow`):

  ```bash
  node -e "const f='.claude-plugin/marketplace.json';const d=JSON.parse(require('fs').readFileSync(f,'utf8'));d.plugins.forEach(p=>p.version='<version>');require('fs').writeFileSync(f,JSON.stringify(d,null,2)+'\n')"
  ```

- A new plugin added between releases carries the current version until the next release bumps it with the rest.
- `CHANGELOG.md` has an entry for every version: what someone who installs the plugins has to do, then every change (see the `changelog` skill). The pushed tag `v<version>` creates the GitHub Release with that entry as its notes.
- Claude Code installs the marketplace from `main`, and updates an installed plugin only when its `version` changes. So a merge to `main` reaches a new install at once, under the current version, and an existing install only with the next release.

## Why

One version for everything means that a single number says exactly which set of skills someone has installed.

**Enforced by:** the Release workflow (`.github/workflows/release.yml`), which fails on a tag that is not the `version` of every plugin.
