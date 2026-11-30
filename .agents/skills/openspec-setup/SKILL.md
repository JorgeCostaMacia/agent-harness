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

Either way the repo gets `openspec/specs/`, `openspec/changes/` and the generated skills (`openspec-propose`, `openspec-explore`, `openspec-apply-change`, `openspec-update-change`, `openspec-sync-specs`, `openspec-archive-change`). People start with `/create-plan` and `/implement-plan-phase`, which work through these generated skills in a repo with OpenSpec. The CLI writes them to `.claude/skills/` and may also write a copy to `.agents/skills/`: commit every folder it writes, as it is. `openspec update` regenerates them, so a folder removed by hand comes back.

When the CLI announces that it collects usage data, tell the person and how its message says to turn it off.

## 4. The config

Start from [`references/config.yaml`](references/config.yaml). The config holds only what belongs to the repo, its context. The house rules for each artifact live in two skills, `create-plan` and `implement-plan-phase`, and the config points to them. The same skills also plan and implement in repos without OpenSpec, with a plan file. A change to the rules then reaches every repo with a plugin update, and nobody edits each config again.

- **The two skills must be installed.** Check that the person has the `workflow` plugin, which holds the `create-plan` and `implement-plan-phase` skills. If not, tell them to install them before the first change.
- **New config:** replace the one `init` wrote. Fill `context` from the repo's `AGENTS.md`. Write what the repo is, what counts as observable behavior there, its stack, the exact build and test commands, the workflow and the base branch of its pull requests. Name the skills that the `AGENTS.md` lists for the code. OpenSpec puts the context in the prompt of every artifact, so the design and the phases follow those skills from the start, not only the code. Summarize; never paste `AGENTS.md` whole. Keep `rules` and `operations` as they are.
- **Existing config:** bring it up to date with the template, but keep what is the repo's own. Replace the house rules that an older setup copied into the config with the template's lines that point to the skills. Keep the rules that the repo added itself. Read the `context` against the repo's `AGENTS.md` and correct what is no longer true (the workflow, the commands). Show the person the difference before you write it.
- `schema: spec-driven` stays. A custom schema is a separate decision, taken after several real changes show what the rules cannot do.

## 5. Tell the repo how to use it

Add this rule to the repo's `AGENTS.md`. If the file has a section of rules that always apply, put it there. If not, add it as a short section near the top.

> **Features start with a plan.** Every `feat` and every breaking change starts with `/create-plan`, which writes an OpenSpec change in this repo, and a person approves it before any code. `/implement-plan-phase` implements one phase per pull request and archives the change with the last phase. Fixes, chores and dependency updates do not need a plan.

## 6. Check and commit

- `openspec list` answers without errors, and `openspec schema which spec-driven` resolves.
- Commit `openspec/`, the generated skills and `AGENTS.md` together, following the repo's commit conventions, and propose the pull request.
- Tell the person that the first change waits for this pull request. A change starts from the base branch, and the base branch has no `openspec/` until the setup merges.
- Tell the person what stays outside this skill. A CI check that fails a `feat` pull request without an OpenSpec change belongs in the repo's workflows.

## Existing behavior

A repository does not need specs for everything before its first change. The specs grow with each change: the first change in an area writes the specs of what it touches, and the next ones modify them.
