# Layout and plugins

Every skill, hook and output style lives once in this repo. The marketplace groups the skills into a few plugins that a person installs by topic; those plugins hold no files of their own and only list the skills they include. Hooks and output styles are small plugins of their own, each in its folder.

## Layout

```text
.agents/skills/<skill>/SKILL.md      the skill, with the frontmatter of frontmatter.md
.agents/skills/<skill>/references/   optional: longer material the skill links to
hooks/<name>/                        a hooks plugin: its folder is the plugin root
hooks/<name>/hooks/hooks.json        the hook registration, with paths under ${CLAUDE_PLUGIN_ROOT}/hooks/
hooks/<name>/hooks/<script>.mjs      the code the hooks run, written as code.md says
hooks/<name>/README.md               what the hooks block, ask or do, and how to run their tests
output-styles/<name>/                an output-style plugin: its folder is the plugin root
output-styles/<name>/output-styles/<name>.md   the style: name, description, keep-coding-instructions: true
.claude-plugin/marketplace.json      the plugins and what each one holds
```

`.agents/skills/` is the folder that several agents read directly (Cursor among them), so the same skills serve them without the marketplace.

## Plugins

Each plugin is an entry in `.claude-plugin/marketplace.json` with the shared `version`, `author` and `license`:

- **A skills plugin** has `"source": "./"` and a `skills` list of skill folders (`./.agents/skills/git-commit`). It can add `dependencies` on other plugins, such as `dotnet` on `principles`.
- **A hooks or output-style plugin** has its own folder as `source` (`./hooks/agent-guards`). Claude Code finds `hooks/hooks.json` and `output-styles/` inside it by itself. Hooks and styles listed from a shared root are not loaded, so they always get their own folder.
- **Never put a `hooks/hooks.json` at the repository root:** every plugin with `"source": "./"` would load it.

Today's plugins are `workflow`, `principles`, `dotnet`, `node`, `agent-guards` and `simplified-technical-spanish`.

## Rules

- **Every skill belongs to exactly one plugin.** A new skill goes into the plugin of its topic, or into a new plugin when no topic fits.
- **The folder name and the skill's `name` are the same.**
- **A file a skill links to lives inside its own folder** and is linked relatively (`references/template.md`). Never link into another skill's folder: a skill must make sense alone.
- **Hooks and output styles get a plugin of their own,** because people turn them on and off apart from the skills.
- **The README lists every plugin and every skill,** with the same descriptions as the marketplace and the skills' frontmatter.

## Why

One copy of each skill means no copy can drift. Plugins by topic keep installs to a few commands, and a hook or a style stays a separate decision.

**Enforced by:** `claude plugin validate .`; the rest is checked in review.
