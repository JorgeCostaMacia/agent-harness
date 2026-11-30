---
name: openspec-setup
description: >-
  Set up OpenSpec in a repository, or update it: check the CLI, run openspec
  init for Claude Code, and write openspec/config.yaml with the house rules
  for proposals, specs, design, tasks and phase-by-phase implementation, on
  the built-in spec-driven schema. Use when the person asks to add, install,
  set up or update OpenSpec, or spec-driven development, in a repo.
disable-model-invocation: true
---

# Set up OpenSpec

OpenSpec keeps the behavior of a repository as specs, and every feature as a change: a proposal, the delta of its specs, a design and the tasks, written and approved before the code. This skill prepares a repository to work that way, on OpenSpec's own `spec-driven` schema with the house rules in `openspec/config.yaml`.

## 1. Before starting

- The working tree is clean and the current branch is one the repo's workflow allows to change (its `AGENTS.md` says which). The setup is a change like any other: it ends in a commit and a pull request.
- Read the repo's `AGENTS.md`: it gives the context for the config and says whether other agents (Cursor, Codex…) are used.

## 2. The CLI

Run `openspec --version`.

- **Installed:** run `openspec version --check` and tell the person when a newer version exists, with the update command it prints. Do not update it yourself.
- **Missing:** stop and give the person the command to install the standalone binary, which needs no Node.js. They run it themselves: it downloads and runs an installer, which an agent must not do.

  ```powershell
  irm https://raw.githubusercontent.com/Fission-AI/OpenSpec/main/scripts/binary/install.ps1 | iex
  ```

  ```bash
  curl -fsSL https://raw.githubusercontent.com/Fission-AI/OpenSpec/main/scripts/binary/install.sh | sh
  ```

  On Windows a new terminal picks up the `PATH`. Continue when `openspec --version` answers.

## 3. Initialize or update

- **No `openspec/` folder yet:** `openspec init --tools claude --profile core --no-animation`. Add the other agents the team uses to `--tools` (`claude,cursor`; `agents` for any tool that reads `AGENTS.md`).
- **`openspec/` already there:** `openspec update`. It refreshes the generated skills and never touches the specs, the changes or the config.

Either way the repo gets `openspec/specs/`, `openspec/changes/` and the generated skills (`/opsx:propose`, `/opsx:explore`, `/opsx:apply`, `/opsx:update`, `/opsx:sync`, `/opsx:archive`) under `.claude/skills/`. They are part of the repo and are committed.

## 4. The config

Start from [`references/config.yaml`](references/config.yaml).

- **New config:** replace the one `init` wrote. Fill `context` from the repo's `AGENTS.md`: what the repo is, its stack, the exact build and test commands, the workflow and the base branch of its pull requests. Summarize; never paste `AGENTS.md` whole. Keep `rules` and `operations` as they are.
- **Existing config:** keep the repo's `context` and any rule it already has. Add only the rules and guidance that are missing, and show the person the difference before writing it.
- `schema: spec-driven` stays. A custom schema is a separate decision, taken after several real changes show what the rules cannot do.

## 5. Tell the repo how to use it

Add to the repo's `AGENTS.md`, in its list of rules that always apply:

> **Features go through OpenSpec.** Every `feat` and every breaking change starts with `/opsx:propose` and is approved before any code. `/opsx:apply` implements one phase per pull request; the last phase's pull request also runs `/opsx:archive`. Fixes, chores and dependency updates do not need a change.

## 6. Check and commit

- `openspec list` answers without errors, and `openspec schema which spec-driven` resolves.
- Commit `openspec/`, the generated skills and `AGENTS.md` together, following the repo's commit conventions, and propose the pull request.
- Tell the person what is left outside this skill: a CI check that fails a `feat` pull request with no OpenSpec change belongs in the repo's workflows.

## Existing behavior

A repository does not need specs for everything before its first change. The specs grow with each change: the first change in an area writes the specs of what it touches, and the next ones modify them.
