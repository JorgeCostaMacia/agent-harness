<p align="center">
  <img src="https://raw.githubusercontent.com/JorgeCostaMacia/agent-harness/main/assets/social-preview.png" width="100%" alt="agent-harness" />
</p>

# agent-harness

Skills, hooks and an output style for AI coding agents, for how work moves: git, pull requests, releases, plans, guards and writing rules. You install them as a Claude Code plugin marketplace ([agentskills.io](https://agentskills.io) standard).

Every skill lives once, in `.agents/skills/`, and the marketplace groups the skills into plugins by topic. Agents that read `.agents/skills/` directly, such as Cursor, can use the same skills without the marketplace.

The skills for how code is written (principles, .NET, messaging, Node) are in [code-harness](https://github.com/JorgeCostaMacia/code-harness).

## Plugins

| Plugin | What it holds |
| --- | --- |
| `git` | Branches, commits, pull requests and releases: a pull-request workflow on main and develop (git-workflow), GitFlow, Conventional Commits with the agent co-author, pull request bodies built from a template, and the changelog of what a consumer has to act on. |
| `planning` | From idea to code: a user-story backlog in GitHub issues, plans and phase-by-phase implementation with or without OpenSpec, OpenSpec setup and specs from existing code, and turning corrections into rules that fail fast. |
| `writing` | How every text in a repo is written: simplified technical English for the prose, and how Markdown is formatted. |
| `agent-guards` | PreToolUse hooks on Bash, PowerShell, Read and Grep that stop an agent before it breaks the repo rules or leaks data: no push, commit, merge or deletion on main or develop in the repo the command runs in, no force push, --no-verify, hooks path change or amend, no removal of release tags, no one-off npx, dlx or uvx downloads, no publishing by hand, no reading or staging secrets and credential files with any command, no printing the GitHub token or the environment, and no download run by a shell or an interpreter. Uploads, gh API writes, discarding work, recursive deletes, merges and account switches ask first, and are blocked in modes that never ask. |
| `simplified-technical-spanish` | The output style "Simplified Technical Spanish": answers in clear, brief technical Spanish with the result first, short sentences in the active voice, one word per concept, the team's technical terms kept in English, no chained gerunds, and code and literals untouched. It keeps the coding instructions. |

### Skills in `git`

| Skill | Description |
| --- | --- |
| [git-workflow](.agents/skills/git-workflow/SKILL.md) | A pull-request workflow on two long-lived branches, main and develop: features, bugfixes and hotfixes enter through pull requests, a release is a pull request from develop to main, squash into the branches and merge commits between them, SemVer tags on main, the hotfix back-merge, what an agent may do on shared branches, and the one-time repository settings. |
| [gitflow](.agents/skills/gitflow/SKILL.md) | A GitFlow workflow for branches and releases: feature/bugfix/release/hotfix start and finish, SemVer tags, default merge messages, commit identity, and the phased-publish caveat. |
| [git-commit](.agents/skills/git-commit/SKILL.md) | Git commits in the Conventional Commits format: one commit per logical change, the co-author trailer of the agent that made it, and the safety rules (no secrets staged, no --no-verify, no amend, no force push, never a commit on main or develop). |
| [create-pull-request](.agents/skills/create-pull-request/SKILL.md) | How a pull request is opened and kept up to date: the base branch the workflow names, a Conventional Commits title, the body built from a template (why, what changes, changelog, evidence, verification, complexity, deploy steps, rollback, authorship), before/after evidence and Mermaid diagrams, the agent label and the assignee, and rewriting the body after every push. |
| [changelog](.agents/skills/changelog/SKILL.md) | How a repository keeps its changelog: one CHANGELOG.md listing, newest first, only what a consumer has to act on (majors, behavior changes, new requirements), written on the release branch with the version bump, while README and AGENTS describe the present and carry no history. |

### Skills in `planning`

| Skill | Description |
| --- | --- |
| [create-backlog](.agents/skills/create-backlog/SKILL.md) | Turn an idea into a backlog of one-line user stories and create it as GitHub issues where only the repository's own people can write (the repo itself when private, a private backlog repo when the code is public): a parent issue with the goal and the expensive decisions, one native sub-issue per story, real dependencies only, a duplicate check before creating, and nothing created before the person approves the list. |
| [create-plan](.agents/skills/create-plan/SKILL.md) | Plan a change before any code: create its branch, explore with read-only subagents, agree the contracts and phases, then write the plan as an OpenSpec change (specs and a plan.md) when the repo has OpenSpec, or as a plan file when it does not. Goal, decisions and out of scope, behavior with concrete scenarios, and vertical phases with their contracts, tests and tasks, each ending in verification, approved by the person. |
| [implement-plan-phase](.agents/skills/implement-plan-phase/SKILL.md) | Implement the next phase of an approved plan, from an OpenSpec change or a plan file: one branch per phase, the test list approved before any code, test first with the expected value from the plan, the points where the agent stops and asks, and the end of each phase with its checks, who implemented it, its commit, pull request title choices and a stop, archiving the plan with the last phase. |
| [openspec-setup](.agents/skills/openspec-setup/SKILL.md) | Set up or update OpenSpec in a repository: check the CLI, run openspec init for Claude Code with project scope, install the spec-plan schema (lean specs, then one plan.md implemented one phase per pull request, with the planning rules inside), and write openspec/config.yaml with the repo context and skillsScope: project. |
| [openspec-create-spec-from-code](.agents/skills/openspec-create-spec-from-code/SKILL.md) | Write the OpenSpec specs of behavior that already exists in the code, scoped to what is about to change: read-only subagents gather the evidence from code and tests, only behavior that was meant and works goes in, doubtful cases are asked in one round, and likely bugs and drift are reported with a ready /create-plan line instead of being specified. |
| [create-rule](.agents/skills/create-rule/SKILL.md) | Turn a convention into a rule that fails fast: agree it with the person, join the repo's existing check, pick the cheapest tool that covers it (compiler or formatter setting, built-in lint rule, banned-API list, plugin, custom rule, convention test), make it an error with a baseline that only shrinks, record it in docs/ with an Enforced by line, and write only a doc when no tool can check it. |

### Skills in `writing`

| Skill | Description |
| --- | --- |
| [simplified-technical-english](.agents/skills/simplified-technical-english/SKILL.md) | How to write English prose in a repository, following the principles of ASD-STE100 Simplified Technical English: one word per meaning, no idioms, short sentences in the active voice, simple tenses, the condition before the instruction, numbered steps and warnings before the step, with code and literals untouched. For pull requests, commits, READMEs, AGENTS.md, docs, skills, issues and changelogs. |
| [code-style-md](.agents/skills/code-style-md/SKILL.md) | How Markdown is written in every repository, whatever the stack and its tools: one paragraph per line, never wrapped by hand and with no forced breaks; no trailing whitespace; code spans for everything literal and bold kept rare; fenced code blocks with their language and commands without a prompt; relative links inside the repo; small tables for comparisons only; sentence-case headings, alerts, Mermaid diagrams, and HTML only where Markdown cannot; and reflowing an existing repo once. |

## Install

In Claude Code, add the marketplace once, then install the plugins that you want:

```text
/plugin marketplace add JorgeCostaMacia/agent-harness
/plugin install git@jorgecostamacia-agent-skills
/plugin install planning@jorgecostamacia-agent-skills
/plugin install writing@jorgecostamacia-agent-skills
/plugin install agent-guards@jorgecostamacia-agent-skills
/plugin install simplified-technical-spanish@jorgecostamacia-agent-skills
```

`planning` depends on `git`, so its installation brings `git` too. Then `/skills` lists them. [CHANGELOG.md](CHANGELOG.md) says what an update asks of you, when it asks anything. To update:

```text
/plugin marketplace update jorgecostamacia-agent-skills
```

## Layout

```text
.agents/skills/<skill>/SKILL.md     every skill, once, with its references/
hooks/<name>/                       a hooks plugin: hooks/hooks.json and the code it runs
output-styles/<name>/               an output-style plugin: output-styles/<name>.md
.claude-plugin/marketplace.json     the plugins: which skills, hooks and styles each one holds
```

To add a skill, a hook or a style, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE).
