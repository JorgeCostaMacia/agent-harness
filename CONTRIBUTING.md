# Contributing

This repository is a Claude Code plugin marketplace. Every skill lives once in `.agents/skills/`, the hooks in `hooks/` and the output styles in `output-styles/`. The marketplace groups them into plugins by topic. The conventions are in [`docs/`](docs), one file each. [`AGENTS.md`](AGENTS.md) lists them and says when each one applies.

A skill about how code is written (a principle, a stack, a library) goes to [code-harness](https://github.com/JorgeCostaMacia/code-harness), not here.

## Add a skill

First check that no skill here already covers it.

1. Create `.agents/skills/<name>/SKILL.md`, with a `references/` folder if it needs one: [docs/skills/plugins.md](docs/skills/plugins.md).
2. Write the frontmatter: [docs/skills/frontmatter.md](docs/skills/frontmatter.md).
3. Add its path to the `skills` of the plugin of its topic in `.claude-plugin/marketplace.json`. Add its row to the README table of that plugin: one short sentence that says when to use it. When the plugin's description lists what the plugin holds, update it in `marketplace.json` and in the README plugin table too.

## Add hooks, an output style or other code

Follow [docs/skills/plugins.md](docs/skills/plugins.md) for the layout and the plugin entry, and [docs/skills/code.md](docs/skills/code.md) for the code and its tests. Run the tests before opening a pull request:

```bash
node --test "hooks/*/hooks/*.test.mjs"
```

## Check the marketplace

```bash
pnpm install --frozen-lockfile
pnpm run validate
```

`pnpm run validate` runs `claude plugin validate .` with the Claude Code CLI that `pnpm-lock.yaml` pins. The package's postinstall stays denied (`allowBuilds` in `pnpm-workspace.yaml`), so the script runs the CLI through its `cli-wrapper.cjs`. A new CLI version is a dependency update: pick one at least 3 days old. Dependabot (`.github/dependabot.yml`) proposes the updates of the lockfile and of the workflows, with the same 3-day wait.

## Formatting

UTF-8, LF, two-space indent (see `.editorconfig`). Markdown as the `markdown` skill says: one paragraph per line, never wrapped by hand.

## Test locally

```text
/plugin marketplace add ./
/plugin install <plugin>@jorgecostamacia-agent-skills
```
