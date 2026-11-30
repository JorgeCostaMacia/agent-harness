# Contributing

This repo is a Claude Code plugin marketplace. Each skill, or set of hooks, is its own plugin under `plugins/`. The conventions live in [`docs/`](docs), one file each; [`AGENTS.md`](AGENTS.md) lists them and says when each one applies.

## Add a skill

1. Decide whether it is generic or `-dotnet`: [docs/skills/kinds.md](docs/skills/kinds.md).
2. Create `plugins/<name>/` with its `.claude-plugin/plugin.json` and `SKILL.md`: [docs/skills/plugins.md](docs/skills/plugins.md).
3. Write the frontmatter: [docs/skills/frontmatter.md](docs/skills/frontmatter.md).
4. Register it in `.claude-plugin/marketplace.json` and add its row to `README.md`, with the same description as its `plugin.json`.

## Add hooks or other code

Follow [docs/skills/plugins.md](docs/skills/plugins.md) for the layout and [docs/skills/code.md](docs/skills/code.md) for the code and its tests. Run the tests before opening a pull request:

```bash
node --test plugins/<name>/hooks/
```

## Formatting

UTF-8, LF, two-space indent (see `.editorconfig`). Markdown as the `code-style-md` skill says: one paragraph per line, never wrapped by hand.

## Test locally

```text
/plugin marketplace add JorgeCostaMacia/agent-harness
/plugin install <name>@jorgecostamacia-agent-skills
```
