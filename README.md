<p align="center">
  <img src="https://raw.githubusercontent.com/JorgeCostaMacia/agent-harness/main/assets/social-preview.png" width="100%" alt="agent-harness" />
</p>

# agent-harness

Skills, hooks and an output style for AI coding agents, for how work moves: git, pull requests, releases, plans, guards and writing rules. You install them as a Claude Code plugin marketplace ([agentskills.io](https://agentskills.io) standard).

Every skill lives once, in `.agents/skills/`, and the marketplace groups the skills into plugins by topic. Agents that read `.agents/skills/` directly, such as Cursor, can use the same skills without the marketplace.

The skills for how code is written (the plugins `principles`, `dotnet`, `bus` and `node`) are in [code-harness](https://github.com/JorgeCostaMacia/code-harness).

## Plugins

| Plugin | What it holds |
| --- | --- |
| `git` | Branches, commits, pull requests and releases: a pull-request workflow on main and develop (git-workflow), GitFlow, Conventional Commits with the agent co-author, pull request bodies built from a template, and the changelog of what a consumer has to act on. |
| `planning` | From idea to code: a user-story backlog in GitHub issues, plans and phase-by-phase implementation with or without OpenSpec, OpenSpec setup and specs from existing code, and turning corrections into rules that fail fast. |
| `writing` | How every text in a repository is written: simplified technical English for the prose, and how Markdown is formatted. |
| `agent-guards` | PreToolUse hooks on Bash, PowerShell, Read and Grep that stop an agent before it breaks the repo rules or leaks data: no push, commit, merge or deletion on main or develop in the repo the command runs in, no force push, --no-verify, hooks path change or amend, no removal of release tags, no one-off npx, dlx or uvx downloads, no publishing by hand, no reading or staging secrets and credential files with any command, no printing the GitHub token or the environment, and no download run by a shell or an interpreter. Uploads, gh API writes, discarding work, recursive deletes, merges and account switches ask first, and are blocked in modes that never ask. |
| `simplified-technical-spanish` | The output style "Simplified Technical Spanish": answers in clear, brief technical Spanish with the result first, short sentences in the active voice, one word per concept, the team's technical terms kept in English, no chained gerunds, and code and literals untouched. It keeps the coding instructions. |

### Skills in `git`

| Skill | Use it when |
| --- | --- |
| [git-workflow](.agents/skills/git-workflow/SKILL.md) | You work in a repository on main and develop with pull requests, and you branch, merge, release or tag. |
| [gitflow](.agents/skills/gitflow/SKILL.md) | You work in a repository that follows GitFlow, and you start or finish a feature, a release or a hotfix. |
| [git-commit](.agents/skills/git-commit/SKILL.md) | You want to commit your changes with a Conventional Commit message. |
| [create-pull-request](.agents/skills/create-pull-request/SKILL.md) | You open or update a pull request, and want a body with the why, the changes, the evidence and the rollback. |
| [changelog](.agents/skills/changelog/SKILL.md) | You cut a release, or a change asks its consumers to act, and the repository needs a changelog entry. |

### Skills in `planning`

| Skill | Use it when |
| --- | --- |
| [create-backlog](.agents/skills/create-backlog/SKILL.md) | You want to turn an idea or a project into user stories, as GitHub issues. |
| [create-plan](.agents/skills/create-plan/SKILL.md) | You start a feature or a larger change, and want a plan in phases that a person approves before any code. |
| [implement-plan-phase](.agents/skills/implement-plan-phase/SKILL.md) | You have an approved plan and want to implement its next phase. |
| [openspec-setup](.agents/skills/openspec-setup/SKILL.md) | You want to add OpenSpec to a repository, or bring its setup up to date. |
| [openspec-create-spec-from-code](.agents/skills/openspec-create-spec-from-code/SKILL.md) | A change will touch behavior that has no spec yet, and you want its specs from the code first. |
| [create-rule](.agents/skills/create-rule/SKILL.md) | You correct the agent or agree a convention, and want a check that fails instead of a paragraph to remember. |

### Skills in `writing`

| Skill | Use it when |
| --- | --- |
| [simplified-technical-english](.agents/skills/simplified-technical-english/SKILL.md) | You write English text in a repository: a pull request, a commit, a README, a doc or a skill. |
| [markdown](.agents/skills/markdown/SKILL.md) | You write or review any Markdown file in a repository. |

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
