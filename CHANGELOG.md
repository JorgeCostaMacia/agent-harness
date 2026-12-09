# Changelog

Every released version, newest first. Each entry starts with what someone who installs these skills has to do, when there is something, then lists every change that reaches them. Changes to the docs, CI, tests or build alone are not listed. Up to 3.3.1, an entry listed only what to act on, and versions with nothing to act on were not listed.

## [5.1.7](https://github.com/JorgeCostaMacia/agent-harness/compare/v5.1.6...v5.1.7) (2026-12-09)


### Fixed

* **agent-guards:** read the resumes, --ff-only, --track and --detach of git in any unique prefix ([2844140](https://github.com/JorgeCostaMacia/agent-harness/commit/2844140214cbe0270bfd236cc4c6f8bc04ea847f))
* take the times of a plan from the clock in UTC ([2844140](https://github.com/JorgeCostaMacia/agent-harness/commit/2844140214cbe0270bfd236cc4c6f8bc04ea847f))

## [5.1.6](https://github.com/JorgeCostaMacia/agent-harness/compare/v5.1.5...v5.1.6) (2026-12-09)


### Fixed

* **agent-guards:** close the gaps that the full review found ([#109](https://github.com/JorgeCostaMacia/agent-harness/issues/109)) ([6a09051](https://github.com/JorgeCostaMacia/agent-harness/commit/6a090513d09424d5d8772035339498b911dfb440))
* make git-workflow, git-commit and the openspec skills match how their steps run ([#110](https://github.com/JorgeCostaMacia/agent-harness/issues/110)) ([ffe2a21](https://github.com/JorgeCostaMacia/agent-harness/commit/ffe2a212e8a0357439d481cfe4c08c592d8c405f))

## [5.1.5](https://github.com/JorgeCostaMacia/agent-harness/compare/v5.1.4...v5.1.5) (2026-12-08)


### Fixed

* **create-pull-request:** keep nested parentheses out of a description that release-please reads ([#105](https://github.com/JorgeCostaMacia/agent-harness/issues/105)) ([2adc3c8](https://github.com/JorgeCostaMacia/agent-harness/commit/2adc3c80a2385872e15efe5a2df33e21b35d55ee))

## [5.1.4](https://github.com/JorgeCostaMacia/agent-harness/compare/v5.1.3...v5.1.4) (2026-12-08)


### Fixed

* **create-pull-request:** keep the release-please keywords out of the sentences of a description ([#103](https://github.com/JorgeCostaMacia/agent-harness/issues/103)) ([691da2b](https://github.com/JorgeCostaMacia/agent-harness/commit/691da2bf02917f0a03c9148a3951d93ab2d20cb7))

## [5.1.3](https://github.com/JorgeCostaMacia/agent-harness/compare/v5.1.2...v5.1.3) (2026-12-03)


### Fixed

* **git-workflow:** let the publish environments accept release/&lt;major&gt;.x ([#101](https://github.com/JorgeCostaMacia/agent-harness/issues/101)) ([dd3859a](https://github.com/JorgeCostaMacia/agent-harness/commit/dd3859a528442e95a59b2b6813c76fad18fc5b64))

## [5.1.2](https://github.com/JorgeCostaMacia/agent-harness/compare/v5.1.1...v5.1.2) (2026-12-03)


### Fixed

* **git-workflow:** name the changelog groups in place of the changelog skill ([#99](https://github.com/JorgeCostaMacia/agent-harness/issues/99)) ([0d047c3](https://github.com/JorgeCostaMacia/agent-harness/commit/0d047c31c811672663260f527c5b16b55c1fd2d6))

## [5.1.1](https://github.com/JorgeCostaMacia/agent-harness/compare/v5.1.0...v5.1.1) (2026-12-03)


### Fixed

* **agent-guards:** catch secret reads through a redirect, ANSI-C quoting, one-line functions, brace refs and more wrappers ([#97](https://github.com/JorgeCostaMacia/agent-harness/issues/97)) ([ebf2ceb](https://github.com/JorgeCostaMacia/agent-harness/commit/ebf2ceb67b9b96e319c3ef27e6d6ec91f04d83dc))

## [5.1.0](https://github.com/JorgeCostaMacia/agent-harness/compare/v5.0.2...v5.1.0) (2026-12-03)


### Added

* **git-workflow:** release only for changes that reach consumers ([#95](https://github.com/JorgeCostaMacia/agent-harness/issues/95)) ([d4113db](https://github.com/JorgeCostaMacia/agent-harness/commit/d4113db4920405d841e2e2cac3d11a7fd4febe45))

## [5.0.2](https://github.com/JorgeCostaMacia/agent-harness/compare/v5.0.1...v5.0.2) (2026-12-03)


### Fixed

* **agent-guards:** read heads/ and tags/ refs, take only whole versions as tags, and let help through ([#91](https://github.com/JorgeCostaMacia/agent-harness/issues/91)) ([2a6b7a1](https://github.com/JorgeCostaMacia/agent-harness/commit/2a6b7a1347c846b4d91d97bf0599d263e3772aa6))
* **git-workflow:** propose a release for every commit type, and align the changelog, the hotfix and the docs ([#92](https://github.com/JorgeCostaMacia/agent-harness/issues/92)) ([3340790](https://github.com/JorgeCostaMacia/agent-harness/commit/3340790c66e5fd73a6c4156fad6e390d52357b0a))


### Maintenance

* pin github-workflows to v3 ([9e698f8](https://github.com/JorgeCostaMacia/agent-harness/commit/9e698f8a3e23bc50aef45ca8c02a85cdc5bb4bb6))

## [5.0.1](https://github.com/JorgeCostaMacia/agent-harness/compare/v5.0.0...v5.0.1) (2026-12-03)


### Fixed

* **changelog:** say what to do only in a breaking change where release-please writes the entry ([#88](https://github.com/JorgeCostaMacia/agent-harness/issues/88)) ([09ffb18](https://github.com/JorgeCostaMacia/agent-harness/commit/09ffb1829a393b53aebe8bedf4d036304c08ae34))

## [5.0.0](https://github.com/JorgeCostaMacia/agent-harness/compare/v4.1.0...v5.0.0) (2026-12-03)


### ⚠ BREAKING CHANGES

* **git-workflow:** a repository that follows git-workflow releases with release-please. It adds release-please-config.json and .release-please-manifest.json, calls github-release-please of github-workflows v2.1.0 from its Release workflow on pushes to main, allows Actions to create pull requests, allows googleapis/release-please-action, and lets its tag ruleset allow creations. New work branches have no feature/ or bugfix/ prefix.

### Added

* **git-workflow:** release with release-please, and name work branches without a prefix ([#86](https://github.com/JorgeCostaMacia/agent-harness/issues/86)) ([9e53b21](https://github.com/JorgeCostaMacia/agent-harness/commit/9e53b21bd40a2f47569ba395595bc14b73851a5d))


### Maintenance

* follow Conventional Commits for the version bump, and squash with the pull request body ([#84](https://github.com/JorgeCostaMacia/agent-harness/issues/84)) ([f9fc598](https://github.com/JorgeCostaMacia/agent-harness/commit/f9fc598815b4f3b812e051af077e08a85e50c3e9))

## 4.1.0

`agent-guards` asks before every tag push, because a `v*` tag is a release: in auto mode the push is blocked, and the agent gives you the command. It blocks a commit, a push or a deletion on a `release/<major>.x` branch, like on `main`, and deleting or moving any release tag, `v2` and `1.4.0` included. A repository that follows `git-workflow` adds its `release/<major>.x` branches to the ruleset of `main`.

### Added

- `agent-guards` protects `release/<major>.x` like `main`: no commit, push, pull of another branch, reset or deletion. (#81)

### Changed

- `agent-guards` asks before `git push` of a tag: a `v` tag, a version, `refs/tags/…`, `git push origin tag <name>`, `--tags` and `--follow-tags`. (#80, #81, #82)
- `git-workflow`: `-dev` prereleases go to npm under the dist-tag `dev`; the person decides each merge; a web or a service opens the version pull request with only its changelog entry; an old major's patch goes to npm under its own dist-tag, and its entry also reaches `main`; `release/<major>.x` is in the ruleset of `main` and in CI. (#80, #81, #82)
- `implement-plan-phase` and the spec-plan schema: the pull request of the last phase says `Closes #<story>`. (#81)
- `changelog` groups cover `perf`, `style`, `chore` and `revert`. `gitflow` writes an entry for every version. (#81)

### Fixed

- `agent-guards`: `git checkout release/3.x` was read as a file checkout; a wildcard refspec did not protect `release/<major>.x`; the refspec `:`, `--prune` with a tag refspec, `git update-ref` on a tag, `-Cmain` and `gh api -X PATCH` on a protected branch or a tag got through. (#82)
- `agent-guards`: the `--delete-branch` and `--all` messages no longer say that every repository has `develop`. (#80)

### Maintenance

- The Release workflow fails when the tag is not the `version` of every plugin. (#81)
- CI runs on `release/<major>.x` too. `CODEOWNERS` names the owner. (#80, #82)
- Docs: `docs/releases.md`, `CONTRIBUTING.md`, the README, `plugins.md` and `openspec-create-spec-from-code` follow the main-only model. (#81, #82)

## 4.0.0

`git-workflow` now works on one long-lived branch, `main`, with release tags. A repository that follows it removes `develop` first, as the last section of the skill says: release what `develop` holds, move CI and Dependabot to `main`, pin github-workflows `@v2`, apply the rulesets, and delete `develop`. While `develop` exists, the skill stops and says so. `changelog` now gives every version an entry: from the next release, write one even when there is nothing to act on.

### Changed

- `git-workflow` moves to one branch, `main`: feature and bugfix branches from `main`, squashed; `-dev` prereleases from CI; the agent proposes the version from the commits and the person confirms it; a hotfix is a bugfix to `main`, and `release/<major>.x` patches an old major. `changelog` gives every version an entry that starts with what to do and lists every pull request. (#78)

## 3.3.1

`agent-guards` blocks `npm` and `yarn` installs also in a package folder below a pnpm workspace root. It also blocks the release-age settings as `npm_config_` or `pnpm_config_` environment variables of a `pnpm` run, and `pnpm config set` or `delete` of `minimum-release-age` and `minimum-release-age-exclude`: change the wait only in `pnpm-workspace.yaml`.

## 3.3.0

`openspec-setup` installs OpenSpec's skills on the machine (`openspec init --scope global`, `skillsScope: global`), not in the repository: committed copies had to be regenerated in every repository after each CLI update. In a repository set up before, run `/openspec-setup` again: it sets `skillsScope: global`, removes the committed `openspec*` skills from `.agents/skills/` and `.claude/skills/`, and ignores those folders. On each machine, `openspec update` refreshes the skills for every repository.

## 3.2.0

`agent-guards` blocks the installs of `npm` and `yarn` in a repository that pins pnpm (`pnpm-lock.yaml`, or `packageManager` set to pnpm): use pnpm. It also blocks the pnpm options that skip the release-age wait for one run (`--minimum-release-age`, `--minimum-release-age-exclude`) and `pnpm audit --fix` without `--no-add-release-age-exclusions`.

## 3.1.2

`agent-guards` blocks `gh pr merge --delete-branch` (`-d`): it deletes the head branch, and the head of a release pull request is `develop`. Merge without it, and delete a feature branch after the merge. Copy the four new `deny` rules of [agent-settings](https://github.com/JorgeCostaMacia/agent-settings) 1.1.0 into your repositories.

## 3.1.0

`create-pull-request` captures the evidence of a change that shows in a browser with the repository's own Playwright, from the build, at desktop and mobile widths. A repository with a web can add an `**Evidence:** browser` line to its `AGENTS.md`, with its build and preview commands, its address and its visual paths. Without the line, the agent decides from the diff. A repository without Playwright gets no screenshots, and the pull request says why.

`agent-guards` now blocks a call when the guard itself fails, instead of letting it through. If a bug in the guard blocks your calls, run the command yourself or turn `agent-guards` off until a fix ships. The reference permission rules for a repository are in [agent-settings](https://github.com/JorgeCostaMacia/agent-settings).

## 3.0.1

`agent-guards` blocks more and asks more. `rm -r` and `Remove-Item -Recurse` now ask, and so do `gh` comments, edits, labels, releases and repository settings. In the modes that never ask, those calls are blocked. Reading `.envrc` and printing a variable whose name holds `TOKEN`, `SECRET` or `PASSWORD` are blocked.

## 3.0.0

Each skill was a plugin of its own. Uninstall the per-skill plugins of this marketplace. Install `git`, `planning` (which depends on `git`) and `writing` for the skills, `agent-guards` for the hooks and `simplified-technical-spanish` for the output style, as you need them. The skills keep their names, except `code-style-md`, which is now `markdown`: a repo whose `AGENTS.md` or docs name `code-style-md` names `markdown` instead.

The skills for how code is written (`solid`, `clean-architecture`, `ddd`, `testing`, `logging`, `messaging`, every `-dotnet` skill, `pnpm` and `astro`) moved to [code-harness](https://github.com/JorgeCostaMacia/code-harness). Add `JorgeCostaMacia/code-harness` and install its plugins from `jorgecostamacia-code-skills`.

`openspec-setup` installs the `spec-plan` schema: lean specs and one `plan.md` for each change, implemented one phase per pull request. A repo set up before keeps `spec-driven` until `openspec-setup` runs again in it. Finish its changes in progress first.

`agent-guards` is new. Once installed, it blocks commits, pushes and merges on main and develop, force pushes, amends, one-off downloads, publishing by hand, environment dumps, and reads of secret and credential files, `appsettings*.json`, `launchSettings.json` and `nuget.config` included. It asks before uploads, `gh` writes, discarding work and recursive deletes. In the modes that never ask, it blocks what it would ask.

## 2.0.0

Every .NET skill is renamed from `-net` to `-dotnet`, like the library repositories (`build-net` is `build-dotnet`, `ddd-net` is `ddd-dotnet`, `bus-net` is `bus-dotnet`, `bus-kafka-net` is `bus-kafka-dotnet`…; the stack-agnostic skills keep their names). Uninstall the `-net` plugins and install the `-dotnet` ones. The skills now point at the libraries' new repositories and package ids: the domain building blocks are `JorgeCostaMacia.DDD.*` (ddd-dotnet), and Quartz, Serilog and each bus transport have a repository of their own (quartz-dotnet, serilog-dotnet, bus-dotnet, bus-kafka-dotnet, bus-rabbitmq-dotnet).
