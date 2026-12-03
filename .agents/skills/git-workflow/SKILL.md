---
name: git-workflow
description: >-
  A pull-request workflow on one long-lived branch, main: every change enters
  main through a squashed pull request, and a release is a version pull request
  and then a `vX.Y.Z` tag that publishes or deploys. Use it whenever the work
  touches branching, pushing or releasing in a repository whose AGENTS.md says
  it follows git-workflow: starting a feature or a bugfix; pushing a branch;
  opening or merging a pull request; preparing or cutting a release; bumping
  the version; tagging; patching an old major; or moving a repository over
  from develop and main or from gitflow. Use it even when the person does not
  name it ("push this", "ship it", "merge the PR", "cut a release", "saca una
  versión", "tag it"). It encodes the branch model, how the agent proposes the
  version from the commits, the release and hotfix procedures, tag validation,
  what an agent may and may not do, and the one-time repository settings. A
  repository that follows gitflow keeps gitflow.
---

# Git workflow

One branch lives forever: `main`. Every change is a short branch that enters `main` through a squashed pull request. A merge to `main` deploys to the development environment or publishes a prerelease. A tag `v*` on `main` is the release: it deploys to production or publishes the stable package.

The repository's `AGENTS.md` says which workflow it follows. A repository that follows `gitflow` keeps `gitflow` until someone moves it to this workflow (see the last section). Never mix the two in one repository.

## Before following it

Check that the repository really is set up for this workflow:

- Its `AGENTS.md` names `git-workflow`. When it names another workflow, follow that one and say so. When it names none, ask the person which workflow the repository follows.
- `git ls-remote --heads origin develop` shows nothing. When `develop` still exists, the repository has not moved yet: tell the person, and follow the last section if they want to move it now.
- `gh repo view --json defaultBranchRef,mergeCommitAllowed,squashMergeAllowed,rebaseMergeAllowed` shows `main` as the default branch, squash allowed, and merge commit and rebase off.
- `gh api repos/<owner>/<repo> --jq '{squash_merge_commit_title, squash_merge_commit_message, delete_branch_on_merge}'` shows `PR_TITLE`, `PR_BODY` and `true`.

If a setting is missing, tell the person which setting and how to change it (see "Repository settings"). Go on only when they say so. A change to a repository setting is their decision.

## Branch model

| Branch | Starts from | Enters through | Merge method |
| --- | --- | --- | --- |
| `feature/<name>-<ts>` | `main` | pull request to `main` | squash |
| `bugfix/<name>-<ts>` | `main` | pull request to `main` | squash |
| `release/<version>` | `main` | pull request to `main` | squash |
| `release/<major>.x` | the last tag of an old major | never merges | |

- `main` is the default branch. People see, clone and install it. Its tip is what the development environment runs, and the latest stable tag is what production runs.
- Squash only: one commit per pull request, whose message is the pull request title in Conventional Commits. The history reads as a list of changes, and the commit types say how the next version grows.
- `Closes #12` in a pull request closes the issue when the pull request merges.
- A `release/<version>` branch only carries the version bump and the changelog entry. It lives for minutes, not days.
- A `release/<major>.x` branch exists only to patch an old major (see "Hotfix").
- Branch prefixes are only `feature`, `bugfix` and `release`. `chore`, `docs` and the rest are commit types, not branch prefixes.
- `<name>`: a lowercase letter or digit first, then lowercase letters, digits and `. _ - /`. Uppercase letters, spaces and accents are not valid. Reject them; do not correct them. `<ts>` is the local time as `YYYYMMDDHHmm`.

## Feature or bugfix

1. Validate `<name>`. Check that the working tree is clean.
2. `git switch main && git pull --ff-only`
3. `git switch -c feature/<name>-<ts>` (`bugfix/` for a bugfix).
4. `git push -u origin <branch>` for backup.
5. If `main` moved, merge it before you open the pull request: `git fetch origin && git merge origin/main`. Never rebase a branch that is already pushed: that needs a force push.
6. Open the pull request with `--base main`. Its title is a Conventional Commit, because it becomes the squash commit.
7. The checks pass and a person merges it. After the merge, run `git switch main && git pull --ff-only`.
8. Before you delete the local branch, run `gh pr view <branch> --json state,headRefOid`. Check that `state` is `MERGED` and that `headRefOid` is the tip of the local branch (`git rev-parse <branch>`). If not, stop and tell the person: the branch can hold work that is not merged.
9. Delete the local branch with `git branch -D <branch>`. After a squash, `-d` refuses the branch as unmerged, although its changes are in `main`.

## Versions

A package keeps its version in its files (`VersionPrefix` in the root `Directory.Build.props`, `version` in `package.json`). The file says the latest released version or the one about to be released. A repository that keeps several version files bumps all of them together.

- On each merge to `main`, CI publishes a prerelease `X.Y.Z-dev.<run>`, on npm with the dist-tag `dev` so that `latest` stays the stable version. When the tag `v<file version>` already exists, CI bumps the patch (`1.4.0` gives `1.4.1-dev.<run>`); when it does not, CI uses the file version (`1.5.0-dev.<run>`). The agent never chooses or publishes these versions.
- On a tag, CI checks that the `X.Y.Z` of the tag is the version in the files, then publishes. A tag that does not match publishes nothing and fails.
- A tag with a suffix (`v1.5.0-rc.1`) is a prerelease: CI publishes it and marks its GitHub Release as a pre-release.
- A release never references a prerelease of another package (`-dev`, `-rc`). Before you propose a release, check the package references.

A web or a service keeps no version in its files. Its release is only the tag. Semantic versioning from the commits is the default; where the repository's `AGENTS.md` gives another scheme (a date, or a major tied to another package), follow it.

## Release

The person asks for the release. The agent proposes the version, the person decides it, and the person decides each merge and approves the tag.

1. **Propose the version.**
   - `git fetch origin --tags`. Find the last stable tag (`git describe --tags --abbrev=0 --exclude '*-*' origin/main`) and the changes since it (`git log --oneline <tag>..origin/main`). When nothing is new, there is no release: tell the person. The person sees the same list on GitHub, in the comparison `<tag>...main` or in "Generate release notes".
   - Propose the version from those commits, as Conventional Commits says: a breaking change (`feat!`, `fix!` or a `BREAKING CHANGE` footer) makes a major, a `feat` makes a minor, and a `fix` or a `perf` makes a patch. When the other types are the only new commits (`docs`, `ci`, `chore`, `build`, `test`, `refactor`, `style`), propose no release; the person can still ask for a patch, for example for a dependency update that consumers need.
   - The version is strict SemVer with three parts, unless the repository's `AGENTS.md` gives another scheme, and greater than the last stable tag. `v<version>` exists neither locally (`git tag -l v<version>`) nor on origin (`git ls-remote --tags origin v<version>`). If the tag exists, someone already used that version: never use a version again.
   - Collect the pull requests since the tag and their Changelog sections, as the `changelog` skill says, and draft the entry.
   - Show the person the version, the reason for the bump and the draft entry. Wait for their yes or for another version. A major always needs their explicit confirmation.
2. **The version pull request.** A repository that keeps no version in its files (a web, a service) opens the same pull request with only the changelog entry.
   - `git switch main && git pull --ff-only && git switch -c release/<version>`
   - Bump the version where the repository keeps it, and write the changelog entry in the same commit.
   - Pull request to `main`, titled `chore(release): prepare v<version>`. A person merges it. CI publishes it as one more prerelease, or deploys it to the development environment.
3. **Tag the release.**
   - `git switch main && git pull --ff-only`. Find the commit of the version pull request (`gh pr view <number> --json mergeCommit`).
   - `git tag -a v<version> <commit> --cleanup=verbatim -m "Release v<version>"`
   - Show the person the commit, its subject and the version. Wait for a yes, then `git push origin v<version>`. agent-guards asks before every tag push. When the push is denied, give the person the exact command.
   - The pushed tag starts the release workflows: the tag check, the publish or the deploy to production, and the GitHub Release.

When a step fails, fix it and resume at that step. Never delete or move a tag, and never cut a new version to replace a failed tag or publish without the person's decision.

## Hotfix

A fix for the current major is a normal bugfix to `main`, then a patch release.

To patch an old major that `main` has left behind:

1. The person creates `release/<major>.x` from the last tag of that major, once, and adds it to the ruleset of `main` (see "Repository settings").
2. `git switch release/<major>.x && git pull --ff-only && git switch -c bugfix/<name>-<ts>`. The fix, then a pull request to `release/<major>.x`, squash.
3. The version pull request and the tag as in the release, with `release/<major>.x` in place of `main`. On npm, publish the old major under its own dist-tag (`v<major>`), so that `latest` stays on the current major.
4. Open a separate pull request to `main` with the changelog entry of the patch, and with the fix when it applies to `main` too. The two branches never merge.

## What an agent does and does not do

- It never pushes to `main` or to a `release/<major>.x` branch, and it never force-pushes a shared branch.
- It merges a pull request only when the person asks for that merge in the conversation. Before a merge, name the pull request, its base and what it publishes or deploys, and wait for a yes. "Ship it" or "put this in production" is not by itself the approval to merge or to tag.
- It pushes a tag only after the person says yes to that tag. It never deletes or moves a tag.
- When it cannot push, it does every local step, then stops and gives the person the exact `git push` command.
- It commits as the `git-commit` skill says: the identity, the format of the message and its trailers.

## Packages that publish in tiers

When packages depend on each other through a package registry, a dependent can try a change against a `-dev` prerelease of the package below, but it releases only against a stable version. A tiered set then needs one release per tier. Wait until the registry indexes each tier before the next tier references it. Tell the person before you start, and agree the order with them. Each tier is a normal release with its own tag.

## Repository settings (once per repository)

- `main` is the default branch.
- A ruleset on `main`, and on the `release/<major>.x` branches when they exist: pull request required, the required checks passing, review from code owners (a `CODEOWNERS` file that names the owner), no force push, no deletion. The owner is in the bypass list for pull requests only.
- A ruleset on the tags `v*`: restrict creations, updates and deletions, with only the repository admins in the bypass list.
- The environments that publish or deploy to production accept only the tags `v*`.
- Squash is the only merge method. The squash commit takes the pull request's title and description (`squash_merge_commit_title` set to `PR_TITLE`, `squash_merge_commit_message` set to `PR_BODY`): a pull request with one commit still lands with its title, and the body does not list the branch's commits, which a tool that reads the history would count as more changes. Automatic deletion of head branches is on.
- CI checks that pull request titles use Conventional Commits.

## Moving a repository from develop and main, or from gitflow

1. In gitflow, finish or close every open `release/*` and `hotfix/*` branch with `gitflow` first.
2. Release what `develop` holds, so that `git rev-list --count origin/main..origin/develop` is `0`.
3. Change the base of the open pull requests to `main` (`gh pr edit <number> --base main`), and merge `main` into their branches.
4. In one pull request: CI runs on `main`, on `release/<major>.x` and on the tags `v*`, and no longer on `develop`, Dependabot has no `target-branch`, and `AGENTS.md` and `CONTRIBUTING.md` say the repository follows `git-workflow`.
5. The person applies the repository settings above, removes the protection of `develop` and deletes it.
