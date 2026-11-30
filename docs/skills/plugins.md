# Plugins

Each skill, or each set of hooks, is its own plugin under `plugins/<name>/`, so a person installs only what they need.

## Layout

A skill plugin:

```text
plugins/<name>/
  .claude-plugin/plugin.json   name, description, version, author, license, dependencies
  SKILL.md                     the skill, with the frontmatter of frontmatter.md
  references/                  optional: longer material the skill links to
```

A hooks plugin has no skill:

```text
plugins/<name>/
  .claude-plugin/plugin.json
  hooks/hooks.json             the hook registration, using ${CLAUDE_PLUGIN_ROOT} for paths
  hooks/<script>.mjs           the code the hooks run, written as code.md says
  README.md                    what it blocks, asks or does, and how to run its tests
```

A plugin can also hold an output style, which changes how the agent writes to the person in the conversation. When a skill and an output style share their rules (how to write, for example), they live in the same plugin: the skill for the text that stays in the repository, the output style for the conversation. Each language gets its own plugin, named after the subject and the language (`simplified-technical-english`, `simplified-technical-spanish`), and a plugin starts with the piece it needs today:

```text
plugins/<name>/
  .claude-plugin/plugin.json
  SKILL.md                     optional: the rules for the text that stays in the repository
  output-styles/<style>.md     optional: frontmatter (name, description, keep-coding-instructions: true) and the style
```

An output style replaces part of the agent's system prompt. Without `keep-coding-instructions: true` it also drops the agent's software-engineering instructions, so every style in this repo sets it.

## Rules

- The folder name, the `name` in `plugin.json` and the skill's `name` are the same.
- `plugin.json` carries the release's version, the same for every plugin (see [releases](../releases.md)).
- Register the plugin in `.claude-plugin/marketplace.json` with the same `description` as its `plugin.json`, next to the plugins of its family (a generic skill first, then its `-dotnet` realization).
- Add a row to the table in `README.md` with that same description.
- A file a skill links to lives inside its own plugin folder and is linked relatively (`references/template.md`). Never link into another plugin: each plugin is installed on its own, so `../other-plugin/` does not exist on the user's machine.

## Why

One plugin per skill keeps installs small and lets a skill change without touching the rest. The same description in three places means the marketplace, the README and the installed plugin never disagree.

**Enforced by:** not enforced; checked in review.
