# Contributing

This repository is a Claude Code plugin marketplace. Every skill lives once in `.agents/skills/`, the hooks in `hooks/` and the output styles in `output-styles/`. The marketplace groups them into plugins by topic. The conventions are in [`docs/`](docs), one file each. [`AGENTS.md`](AGENTS.md) lists them and says when each one applies.

A skill about how code is written (a principle, a stack, a library) goes to [code-harness](https://github.com/JorgeCostaMacia/code-harness), not here.

## Branches and pull requests

This repository follows [`git-workflow`](.agents/skills/git-workflow/SKILL.md): a branch from `main` with a flat name (`agent-guards-tag-push-202612031230`), a pull request to `main` whose title is a Conventional Commit, merged with squash. release-please keeps the release pull request; its merge tags the release: [docs/releases.md](docs/releases.md).

## Add a skill

First check that no skill here already covers it.

1. Create `.agents/skills/<name>/SKILL.md`, with a `references/` folder if it needs one: [docs/skills/plugins.md](docs/skills/plugins.md).
2. Write the frontmatter: [docs/skills/frontmatter.md](docs/skills/frontmatter.md).
3. Add `./<name>` to the `skills` of the plugin of its topic in `.claude-plugin/marketplace.json`: the path is relative to the plugin's `source`, `./.agents/skills`. Add its row to the README table of that plugin: one short sentence that says when to use it. When the plugin's description lists what the plugin holds, update it in `marketplace.json` and in the README plugin table too.

## Add hooks, an output style or other code

Follow [docs/skills/plugins.md](docs/skills/plugins.md) for the layout and the plugin entry, and [docs/skills/code.md](docs/skills/code.md) for the code and its tests. Run the tests before opening a pull request:

```bash
node --test "hooks/*/hooks/*.test.mjs"
```

## Check the marketplace

```bash
claude plugin validate .
```

Locally, run it with the Claude Code that you have installed. CI runs it with the Claude Code CLI that [github-workflows](https://github.com/JorgeCostaMacia/github-workflows) pins in its lockfile (`claude-plugin-validate`), so this repository has no `package.json`. Dependabot (`.github/dependabot.yml`) proposes the updates of the workflows, with a 3-day wait.

## Formatting

UTF-8, LF, two-space indent (see `.editorconfig`). Markdown as the `markdown` skill says: one paragraph per line, never wrapped by hand.

## Test locally

```text
/plugin marketplace add ./
/plugin install <plugin>@jorgecostamacia-agent-skills
```
