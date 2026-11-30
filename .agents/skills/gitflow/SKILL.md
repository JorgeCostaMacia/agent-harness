---
name: gitflow
description: >-
  A GitFlow workflow for branches and releases, for a repository whose AGENTS.md
  names gitflow: start and finish a feature, bugfix, release or hotfix, bump the
  version on the release branch, tag `vX.Y.Z`, merge into develop and main, and
  publish. Use it even when the person does not say "gitflow" ("cut a release",
  "ship 2.1.0", "merge this to main", "tag the version", "start a feature for
  X"). A repository on git-workflow uses git-workflow. It covers branch names
  and validation, the transactional release and hotfix finish, default merge
  messages, commit identity, and releases that publish in tiers.
---

# GitFlow

This skill follows the [`gitflow-vscode`](https://github.com/JorgeCostaMacia/gitflow-vscode) extension. When something is not clear, its source is the reference. Follow the skill from the start of any branch or release work. Never merge `develop` into `main` by hand, and never add a tag later by hand.

## Before following it

- The repository's `AGENTS.md` names `gitflow`. When it names another workflow, follow that one and say so. When it names none, ask the person which workflow the repository follows.
- The main branch is `main`, or `master` where that is the one that exists.

## Branch model

| Type | Branch | Starts from | Merges into | Tag |
| --- | --- | --- | --- | --- |
| Feature | `feature/<name>-<ts>` | develop | develop | none |
| Bugfix | `bugfix/<name>-<ts>` | develop | develop | none |
| Release | `release/<version>` | develop | develop and main | `v<version>` |
| Hotfix | `hotfix/<version>` | main | develop and main | `v<version>` |

- The only branch prefixes are `feature`, `bugfix`, `release` and `hotfix`. `chore` is a type of commit message, not a branch prefix.
- A hotfix merges into `develop` even while a release branch is open, because the extension does that. When the open release branch needs the fix, merge `develop` into it by hand.

## Validation

Reject a value that is not valid. Do not correct it.

- **Name** of a feature or bugfix: a lowercase letter or digit first, then lowercase letters, digits and `. _ - /`. Uppercase letters, spaces and accents are not valid.
- **Version** of a release or hotfix: strict SemVer with three parts (`1.0.0`, optionally `1.0.0-rc.1`). The version bump goes on the `release/<version>` branch, not after the merge.
- **Tag:** `v` and the version (`2.0.4` gives `v2.0.4`). Always an annotated tag, created with `--cleanup=verbatim`. Without it, git removes the lines that start with `#` (the Markdown headings) as comments.
- If the tag already exists, locally or on origin, someone already used that version. Choose another version. Never use a version again.

## Merges

- Use `git merge --no-ff --no-edit`, so git keeps its default merge message (`Merge branch '<x>'`). Never pass `-m`: the default message keeps the titles of the GitHub Actions runs the same.
- If a merge conflicts, abort it (`git merge --abort`), so the repository stays as it was.

## Feature or bugfix start

1. Validate `<name>`.
2. Check that the working tree is clean. Run `git checkout develop && git pull`.
3. Run `git checkout -b feature/<name>-<ts>`, where `<ts>` is the local time as `YYYYMMDDHHmm`. Use `bugfix/` for a bugfix.
4. Push the branch for backup: `git push -u origin <branch>` (see "Pushing").

## Feature or bugfix finish

1. Check that the working tree is clean and that the branch exists.
2. Before the merge, tell the person what the finish does: it merges `<branch>` into `develop`, pushes `develop`, and deletes the branch. Show the commands (`git push origin develop`, `git push origin --delete <branch>`, `git branch -d <branch>`). Wait for a yes.
3. Run `git checkout develop && git pull`.
4. Run `git merge --no-ff --no-edit <branch>`.
5. Push `develop`.
6. Delete the branch on the remote first (`git push origin --delete <branch>`), then locally (`git branch -d <branch>`). The remote delete removes the upstream tracking ref, so `-d` does not refuse the branch as "not merged to its upstream".

## Release or hotfix start

1. Validate the version.
2. Check that the working tree is clean. For a release, run `git checkout develop && git pull && git checkout -b release/<version>`. For a hotfix, do the same from `main`.
3. Run `git push -u origin <branch>`.
4. Bump the version of every package or project on this branch, and commit. The extension does not bump the version, so this step is yours. When the version has something that a consumer must act on, its `CHANGELOG.md` entry goes in the same commit (see the `changelog` skill).

## Release or hotfix finish

The finish merges into `develop` first, then into `main`. If any step fails, undo all of them.

1. Before you merge anything, check that the working tree is clean and that `v<version>` exists neither locally (`git tag -l v<version>`) nor on origin (`git ls-remote --tags origin v<version>`). Run `git pull` on `main` and on `develop`, then record their commits for the rollback.
2. Before the first merge, tell the person what the finish does. It merges `<branch>` into `develop` and `main`, tags `v<version>`, pushes `main`, `develop` and the tag, and deletes the branch. Show the commands (`git push --atomic origin main develop --tags`, `git push origin --delete <branch>`, `git branch -d <branch>`). Wait for a yes.
3. Run `git checkout develop && git merge --no-ff --no-edit <branch>`.
4. Run `git checkout main && git merge --no-ff --no-edit <branch>`.
5. Run `git tag -a v<version> main --cleanup=verbatim -m "Release v<version>"`. For a hotfix, the message is `Hotfix v<version>`. Longer notes are possible.
6. Push all the refs at once, so the remote gets all of them or none: `git push --atomic origin main develop --tags`.
7. Delete the branch on the remote first, then locally, as in the feature finish.
8. Leave the repository on `develop`.
9. On any failure (a conflict, a rejected push): abort the merge, delete the tag if you created it, and reset `main` and `develop` to the commits from step 1. Never leave `main` half merged.

## Pushing

The `gitflow-vscode` extension does the pushes itself. When the agent cannot push, or a guard stops it from merging into `develop` or `main`:

1. Do every local step that it can do.
2. Stop before the blocked step.
3. Give the person the exact commands to run, for example `git push -u origin <branch>` or `git push --atomic origin main develop --tags`.

## Commit identity

Commit with the identity that git already has. Do not set one in the command. If you must give one explicitly, use the identity of the repository (`git config user.name` and `git config user.email`, run inside it). A repository can set its own identity (`git config --local`) over the global identity.

## Releases that publish in tiers

Sometimes a release cannot fit in one `release/<version>` branch. When packages depend on each other through a package registry, a dependent can only build against a version that is already published. So a set of packages in tiers (for example tier0, then tier1, then the top) must publish in separate pushes. The registry must index each tier before the next tier references it, and one release branch cannot span that time.

> [!IMPORTANT]
> When this happens, tell the person before you continue, and agree the plan with them. Never change to merges from `develop` to `main` for each tier without telling them. When you release the tiers one by one, the final tag still goes on `main` at the end. It is a normal annotated tag with an atomic push.
