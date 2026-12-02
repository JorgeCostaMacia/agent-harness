# agent-harness

A Claude Code plugin marketplace: skills, hooks and an output style for how work moves. Every skill lives once in `.agents/skills/`, the hooks in `hooks/` and the output styles in `output-styles/`. The marketplace groups them into plugins by topic. The skills for how code is written are in [code-harness](https://github.com/JorgeCostaMacia/code-harness).

## Always

- **Workflow:** this repository follows `git-workflow` ([`.agents/skills/git-workflow/SKILL.md`](.agents/skills/git-workflow/SKILL.md)) for every branch, pull request, release and tag. `main` is the default branch and holds what is released, because Claude Code installs the marketplace from it. Every pull request names its base.
- **Push:** this repository's settings deny `git push` to agents or make it ask first. If the push is denied, do every local step, then give the person the exact `git push` command.
- **Commits:** with the identity that git already has for this repository, in the format of [`git-commit`](.agents/skills/git-commit/SKILL.md).
- **Markdown:** every doc and every `SKILL.md` body follows [`markdown`](.agents/skills/markdown/SKILL.md), one paragraph per line. A `SKILL.md` frontmatter is YAML, and its folded `description` is wrapped as YAML.
- **Checks before a pull request:** `node --test "hooks/*/hooks/*.test.mjs"`, then `pnpm install --frozen-lockfile` and `pnpm run validate` (`claude plugin validate .` with the CLI that `pnpm-lock.yaml` pins).
- **The guard is live:** when agent-guards is installed from this folder, it runs the code of the checked-out branch. A change to `hooks/agent-guards/` acts on your own commands at once.

## Docs

Read only the one that the task needs.

| Doc | Read it when |
| --- | --- |
| [docs/skills/frontmatter.md](docs/skills/frontmatter.md) | You write or change a `SKILL.md` frontmatter: `name`, `description`, `argument-hint`, `disable-model-invocation`. |
| [docs/skills/plugins.md](docs/skills/plugins.md) | You add a skill, a hook or an output style, or change which plugin holds what. |
| [docs/skills/code.md](docs/skills/code.md) | A plugin ships code: hook scripts, helpers, their tests. |
| [docs/skills/outside-input.md](docs/skills/outside-input.md) | A skill reads issues, pull requests or their comments. |
| [docs/releases.md](docs/releases.md) | You cut a release or touch a plugin version. |

## Skills this repository uses

Read each one from its file in this repository, `.agents/skills/<name>/SKILL.md`. An installed plugin can hold an older version.

- `git-workflow`: branches, pull requests, releases and tags.
- `git-commit` and `create-pull-request`: commit messages and pull request bodies.
- `changelog`: when a version needs a `CHANGELOG.md` entry.
- `simplified-technical-english`: every English text in the repository.
- `markdown`: the docs and every `SKILL.md` body.
- `create-rule`: when a convention of this repository should become a check, and the shape of the docs in `docs/`.
- `skill-creator` (from Anthropic, not from this repository): to write or change a skill and its `description`. Where it disagrees with `docs/skills/frontmatter.md`, the doc wins.
