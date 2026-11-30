# agent-harness

A Claude Code plugin marketplace: skills, hooks and conventions for AI coding agents. Every skill lives once in `.agents/skills/`, hooks in `hooks/` and output styles in `output-styles/`; the marketplace groups them into plugins by topic.

## Always

- **Workflow:** this repo follows `git-workflow` ([`.agents/skills/git-workflow/SKILL.md`](.agents/skills/git-workflow/SKILL.md)) for every branch, pull request, release and tag. `main` is the default branch and holds what is released, because Claude Code installs the marketplace from it; every pull request names its base.
- **Commits:** with the identity git already has for this repo, in the format of the `git-commit` skill.
- **Markdown:** every doc and every `SKILL.md` body follows the `code-style-md` skill, one paragraph per line. A `SKILL.md` frontmatter is YAML, its folded `description` wrapped as YAML.

## Docs

Read only the one the task needs.

| Doc | Read it when |
| --- | --- |
| [docs/skills/frontmatter.md](docs/skills/frontmatter.md) | Writing or changing a `SKILL.md` frontmatter: name, description, `disable-model-invocation`. |
| [docs/skills/kinds.md](docs/skills/kinds.md) | Deciding whether a skill is generic or `-dotnet`, its dependencies, and what it may name. |
| [docs/skills/plugins.md](docs/skills/plugins.md) | Adding a skill, a hook or an output style, or changing which plugin holds what. |
| [docs/skills/code.md](docs/skills/code.md) | A plugin ships code: hook scripts, helpers, their tests. |
| [docs/skills/outside-input.md](docs/skills/outside-input.md) | A skill reads issues, pull requests or their comments. |
| [docs/releases.md](docs/releases.md) | Cutting a release or touching a plugin version. |

## Skills this repo uses

- `git-workflow`: branches, pull requests, releases and tags.
- `git-commit` and `create-pull-request`: commit messages and pull request bodies.
- `simplified-technical-english`: every English text in the repo.
- `changelog`: when a version needs a `CHANGELOG.md` entry.
- `code-style-md`: the docs and every `SKILL.md` body.
- `skill-creator`: writing or changing a skill and its `description`.
