---
name: pnpm
description: >-
  Package-management baseline for ANY Node.js work, frontend or backend — use
  when creating or configuring a Node project, adding a package.json, choosing
  a package manager, installing or updating dependencies (pnpm itself
  included), scaffolding frontend apps or JS/TS tooling, or setting up CI for
  a Node repo. It mandates pnpm 12 with supply-chain hardening: dependency
  build scripts denied unless reviewed (allowBuilds), a 3-day minimum release
  age enforced strictly, no exotic transitive sources, pinned package manager and Node 26,
  frozen lockfile in CI, no one-off dlx or npx downloads, and the Prettier
  baseline every Node repo formats with
  (120 columns, single quotes, Markdown one paragraph per line).
---

# pnpm — supply-chain hardened baseline

Any Node project or tooling — front or back — uses **pnpm 12** with this configuration. Rationale: npm supply-chain attacks run through the install scripts of freshly published versions; this setup cuts both vectors.

## Rules

1. **pnpm, not npm/yarn** — strict `node_modules` (no phantom dependencies), and dependency build scripts **never run unreviewed**.
2. **Build scripts go through `allowBuilds`**, a map of package → `true` (may run its scripts) / `false` (reviewed, denied). With the default `strictDepBuilds: true`, an install that meets an unlisted package with build scripts **fails** — that is the review prompt, not a nuisance. Allow only what genuinely compiles or fetches a binary (esbuild, sharp…); deny the rest explicitly. Your own `package.json` scripts are not affected. (pnpm v11 removed `onlyBuiltDependencies`, `neverBuiltDependencies`, `ignoredBuiltDependencies` and `onlyBuiltDependenciesFile`; `pnpx codemod run pnpm-v10-to-v11` migrates them.)
3. **`minimumReleaseAge: 4320`** (3 days, in minutes) : never install a version published less than 3 days ago. People usually detect and pull trojanized releases within that window. pnpm's own default since v11 is 1440 (1 day). Set it explicitly: that also turns on `minimumReleaseAgeStrict`. Then, if no version in range is old enough, resolution fails instead of silently taking a newer one. Own/trusted packages that must land immediately go in `minimumReleaseAgeExclude`.
4. **No exotic transitive sources**: keep `blockExoticSubdeps: true` (the default) — only the root `package.json` may point at a git repo or a tarball URL.
5. **Pin the package manager**: put `"packageManager": "pnpm@<exact version>"` in package.json, so every developer and CI run the same pnpm. Add `"engines": { "pnpm": ">=12" }` as the floor. pnpm refuses to work in a project whose `engines.pnpm` it does not satisfy, so an older pnpm stops with a clear error and does not misread v12 settings. A change of the pin is a dependency update like any other: pick a release at least 3 days old. `pnpm self-update` does **not** apply the repo's `minimumReleaseAge`.
6. **Pin Node too — 26.** With `devEngines.runtime`, pnpm resolves the version, records it exactly (with its checksum) in the lockfile and downloads it when it is missing. Scripts use that runtime, and since v12 a bare `node` run inside the project uses it too. So a machine with another Node installed still runs 26. `engines.node` states the same floor for anyone consuming the package, and CI sets up the same major (`actions/setup-node` with `node-version: 26.x`).
7. **Lockfile committed; CI installs with `--frozen-lockfile`** (the default on CI). pnpm 12 dropped `--frozen-lockfile false`: write `--no-frozen-lockfile`.
8. **Transitive pins via `overrides`** when a vulnerable transitive needs forcing above a bad version.
9. **Settings live in `pnpm-workspace.yaml`**, where pnpm 12 checks them. An unknown key gives a warning with the closest real name. When the pinned pnpm runs, it fails with `ERR_PNPM_UNRECOGNIZED_WORKSPACE_SETTINGS`, so a typo in a security setting does not pass in silence.
10. **No one-off downloads**: `pnpm dlx`, `pnpx` and `npx` fetch a package outside the lockfile, so `minimumReleaseAge`, the `allowBuilds` review and the frozen lockfile do not apply to it. A tool the project uses (a linter, a renderer, a generator) is a devDependency, run with `pnpm exec <tool>` or a `package.json` script. The only exception is a one-off migration the user asks for (a codemod like the one in rule 2), with the version pinned exactly.

## Config

`pnpm-workspace.yaml`:

```yaml
minimumReleaseAge: 4320   # 3 days, in minutes; explicit, so minimumReleaseAgeStrict is on
allowBuilds:              # reviewed packages only: true runs its build scripts, false denies them
  esbuild: true           # fetches its native binary
```

`package.json`:

```json
{
  "packageManager": "pnpm@12.9.1",
  "engines": {
    "node": ">=26",
    "pnpm": ">=12"
  },
  "devEngines": {
    "runtime": {
      "name": "node",
      "version": "^26",
      "onFail": "download"
    }
  }
}
```

Optional, stricter: `trustPolicy: no-downgrade` fails an install when a package's trust evidence (provenance, trusted publishing) drops below what its earlier releases had. That drop is the signature of a hijacked maintainer account. Exceptions go in `trustPolicyExclude` (`'pkg@1.2.3'`).

## Formatting baseline

Every Node repo formats with Prettier, a devDependency like any other, with the same three options whatever the framework:

```json
{
  "printWidth": 120,
  "singleQuote": true,
  "proseWrap": "never"
}
```

- `printWidth: 120`, the same width as C#: Prettier's default is 80, and a framework that generates its own config (`ng new` sets 100) gets 120 instead.
- `proseWrap: "never"` keeps the `code-style-md` skill's one paragraph per line in every `.md` of the repo. Prettier joins a hand-wrapped paragraph, and the check stops one coming back.
- A framework's own entries stay beside them: Astro's plugin and its `*.astro` parser override, Angular's `*.html` override.
- `format` (`prettier --write .`) and `format:check` (`prettier --check .`) scripts; `format:check` runs in the CI gate. Put generated files (the build output, the lockfile) in `.prettierignore`.

## When scaffolding or updating

- New Node project → this setup from the first commit, before any `pnpm add`.
- An install that stops on unreviewed build scripts: look at what the package's script does. Then add it to `allowBuilds` as `true` (it really builds something) or `false` (it does not need to). Never `dangerouslyAllowAllBuilds`.
- Never work around a blocked script with `pnpm rebuild` / manual script runs without the same scrutiny.
- `pnpm outdated` lists what can move; an update still lands only versions older than `minimumReleaseAge`.
