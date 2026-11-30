# Releases and versions

All plugins share one version, the release's. Every plugin entry in `.claude-plugin/marketplace.json` carries it, so a plugin version is a git tag and a GitHub Release, and any installed skill traces back to the exact commit.

## Rules

- A release sets the `version` of **every** plugin in `.claude-plugin/marketplace.json` to the release version, changed or not. Never bump one plugin on its own.
- The bump happens on the release branch the workflow names (see `AGENTS.md`), in one commit:

  ```bash
  node -e "const f='.claude-plugin/marketplace.json';const d=JSON.parse(require('fs').readFileSync(f,'utf8'));d.plugins.forEach(p=>p.version='<version>');require('fs').writeFileSync(f,JSON.stringify(d,null,2)+'\n')"
  ```

- A new plugin added between releases carries the current version until the next release bumps it with the rest.
- `CHANGELOG.md` lists only what someone who installs the plugins has to act on (see the `changelog` skill). The pushed tag `v<version>` creates the GitHub Release with that entry as its notes.
- Claude Code installs the marketplace from `main`: nothing merged into `develop` reaches anyone until it is released.

## Why

One version for everything is the same model as the libraries' central `VersionPrefix`: a single number says exactly which set of skills someone has installed.

**Enforced by:** not enforced; checked when cutting the release.
