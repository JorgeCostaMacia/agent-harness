# Layout and plugins

Every skill, hook and output style lives once in this repo. The marketplace groups them into a few plugins that a person installs by topic. A plugin holds no files of its own: it only lists what it includes.

## Layout

```text
.agents/skills/<skill>/SKILL.md      the skill, with the frontmatter of frontmatter.md
.agents/skills/<skill>/references/   optional: longer material the skill links to
hooks/<name>/hooks.json              a hook registration, with paths under ${CLAUDE_PLUGIN_ROOT}/hooks/<name>/
hooks/<name>/<script>.mjs            the code the hooks run, written as code.md says
hooks/<name>/README.md               what the hooks block, ask or do, and how to run their tests
output-styles/<name>.md              an output style: name, description, keep-coding-instructions: true
.claude-plugin/marketplace.json      the plugins and what each one holds
```

`.agents/skills/` is the folder that several agents read directly (Cursor among them), so the same skills serve them without the marketplace.

## Plugins

Each plugin is an entry in `.claude-plugin/marketplace.json` with `"source": "./"`, the shared `version`, `author` and `license`, and the lists of what it holds:

- `skills`: paths to skill folders (`./.agents/skills/git-commit`).
- `hooks`: the path to a hook registration (`./hooks/agent-guards/hooks.json`).
- `outputStyles`: the path to an output style (`./output-styles/simplified-technical-spanish.md`).
- `dependencies`: other plugins it needs, such as `dotnet` on `principles`.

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
