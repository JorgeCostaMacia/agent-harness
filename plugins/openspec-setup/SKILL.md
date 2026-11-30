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

OpenSpec keeps the behavior of a repository as specs, and every feature as a change. A change has a proposal, the delta of its specs, a design and the tasks. The person approves them before anyone writes the code. This skill prepares a repository to work that way, on OpenSpec's own `spec-driven` schema with the house rules in `openspec/config.yaml`.

## 1. Before starting

- The working tree is clean. The setup is a change like any other, so create its branch first, as the repo's workflow says. The repo's `AGENTS.md` names the workflow. Both `gitflow` and `git-workflow` use a `feature/…` branch from `develop`.
- Read the repo's `AGENTS.md`. It gives the context for the config. It also says whether the team uses other agents (Cursor, Codex…) and in which language the repo's docs are.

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

- **No `openspec/` folder yet:** `openspec init --tools claude --scope project --profile core --no-animation`. Add the other agents the team uses to `--tools` (`claude,cursor`; `agents` for any tool that reads `AGENTS.md`). Add `--language <language>` when the repo's docs are not in English, so the artifacts match them.
- **`openspec/` already there:** `openspec update --scope project`. It refreshes the generated skills and never touches the specs, the changes or the config.

**Always `--scope project`.** Without it the CLI installs its skills for the whole machine, not in the repo. Check whether an earlier run did: look for `openspec-*` folders in `~/.agents/skills/` and `~/.claude/skills/`. When they are there, tell the person: those global copies load in every session, of every repo, and can shadow the repo's own. Removing them is their choice.

Either way the repo gets `openspec/specs/`, `openspec/changes/` and the generated skills (`openspec-propose`, `openspec-explore`, `openspec-apply-change`, `openspec-update-change`, `openspec-sync-specs`, `openspec-archive-change`). They run as `/openspec-propose` and the like. The CLI writes them to `.claude/skills/` and may also write a copy to `.agents/skills/`: commit every folder it writes, as it is. `openspec update` regenerates them, so a folder removed by hand comes back.

When the CLI announces that it collects usage data, tell the person and how its message says to turn it off.

## 4. The config

Start from [`references/config.yaml`](references/config.yaml).

- **New config:** replace the one `init` wrote. Fill `context` from the repo's `AGENTS.md`. Write what the repo is, its stack, the exact build and test commands, the workflow and the base branch of its pull requests. Summarize; never paste `AGENTS.md` whole. Keep `rules` and `operations` as they are.
- **Existing config:** bring it up to date with the template without losing what is the repo's own. Compare each rule and guidance line with the template. Replace the lines that the template has rewritten and add the lines that are missing. Keep the rules that the repo added itself. Read the `context` against the repo's `AGENTS.md` and correct what is no longer true (the workflow, the commands). Show the person the difference before writing it.
- `schema: spec-driven` stays. A custom schema is a separate decision, taken after several real changes show what the rules cannot do.

## 5. Tell the repo how to use it

Add this rule to the repo's `AGENTS.md`. If the file has a section of rules that always apply, put it there. If not, add it as a short section near the top.

> **Features go through OpenSpec.** Every `feat` and every breaking change starts with `/openspec-propose`, and a person approves it before any code. `/openspec-apply-change` implements one phase per pull request; the last phase's pull request also runs `/openspec-archive-change`. Fixes, chores and dependency updates do not need a change.

## 6. Check and commit

- `openspec list` answers without errors, and `openspec schema which spec-driven` resolves.
- Commit `openspec/`, the generated skills and `AGENTS.md` together, following the repo's commit conventions, and propose the pull request.
- Tell the person that the first change waits for this pull request. A change starts from the base branch, and the base branch has no `openspec/` until the setup merges.
- Tell the person what stays outside this skill. A CI check that fails a `feat` pull request without an OpenSpec change belongs in the repo's workflows.

## Existing behavior

A repository does not need specs for everything before its first change. The specs grow with each change: the first change in an area writes the specs of what it touches, and the next ones modify them.
