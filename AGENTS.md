# agent-harness

A Claude Code plugin marketplace: skills, hooks and an output style for how work moves. Every skill lives once in `.agents/skills/`, the hooks in `hooks/` and the output styles in `output-styles/`. The marketplace groups them into plugins by topic. The skills for how code is written are in [code-harness](https://github.com/JorgeCostaMacia/code-harness).

## Always

- **Workflow:** this repo follows `git-workflow` ([`.agents/skills/git-workflow/SKILL.md`](.agents/skills/git-workflow/SKILL.md)) for every branch, pull request, release and tag. `main` is the default branch and holds what is released, because Claude Code installs the marketplace from it. Every pull request names its base.
- **Commits:** with the identity that git already has for this repo, in the format of the `git-commit` skill.
- **Markdown:** every doc and every `SKILL.md` body follows the `code-style-md` skill, one paragraph per line. A `SKILL.md` frontmatter is YAML, and its folded `description` is wrapped as YAML.

## Docs

Read only the one that the task needs.

| Doc | Read it when |
| --- | --- |
| [docs/skills/frontmatter.md](docs/skills/frontmatter.md) | You write or change a `SKILL.md` frontmatter: name, description, `disable-model-invocation`. |
| [docs/skills/plugins.md](docs/skills/plugins.md) | You add a skill, a hook or an output style, or change which plugin holds what. |
| [docs/skills/code.md](docs/skills/code.md) | A plugin ships code: hook scripts, helpers, their tests. |
| [docs/skills/outside-input.md](docs/skills/outside-input.md) | A skill reads issues, pull requests or their comments. |
| [docs/releases.md](docs/releases.md) | You cut a release or touch a plugin version. |

## Skills this repo uses

- `git-workflow`: branches, pull requests, releases and tags.
- `git-commit` and `create-pull-request`: commit messages and pull request bodies.
- `simplified-technical-english`: every English text in the repo.
- `changelog`: when a version needs a `CHANGELOG.md` entry.
- `code-style-md`: the docs and every `SKILL.md` body.
- `skill-creator`: writing or changing a skill and its `description`.
