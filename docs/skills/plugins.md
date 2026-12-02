# Layout and plugins

Every skill, hook and output style lives once in this repository. The marketplace groups the skills into a few plugins that a person installs by topic. Those plugins hold no files of their own: they only list the skills that they include. Each hook set and each output style is a small plugin of its own, in its own folder.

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

Several agents read `.agents/skills/` directly (Cursor among them), so the same skills serve them without the marketplace.

## Plugins

Each plugin is an entry in `.claude-plugin/marketplace.json` with the shared `version`, `author` and `license`:

- **A skills plugin** has `"source": "./.agents/skills"` and a `skills` list of skill folders relative to it (`./git-commit`). It can add `dependencies` on other plugins, such as `planning` on `git`. Claude Code copies the plugin's `source` folder when it installs the plugin: never the repository root, where `node_modules` (from `pnpm install`) holds links that Windows does not let Claude Code copy, and where the docs, the hooks and the tests do not belong in the plugin. Never `./.agents` either: Claude Code also loads every skill in a `skills/` folder at the plugin's root, so each plugin would load every skill of the repository.
- **A hooks or output-style plugin** has its own folder as `source` (`./hooks/agent-guards`). Claude Code finds `hooks/hooks.json` and `output-styles/` inside it. Claude Code does not load hooks and styles listed from a shared root, so they always get their own folder.
- **Never put a `hooks/hooks.json` in `.agents/skills/`:** every skills plugin would load it.
- **A skill reads only files inside its own folder** (`references/`): the plugin copy holds nothing else of the repository.

The plugins are `git`, `planning`, `writing`, `agent-guards` and `simplified-technical-spanish`.

## Rules

- **Every skill belongs to exactly one plugin.** A new skill goes into the plugin of its topic, or into a new plugin when no topic fits.
- **Every skill here serves any repository, whatever its stack.** It never names a stack, a library or a skill of code-harness. A skill about how code is written goes to code-harness. A tool that a skill runs to check or show a change, such as Playwright or ffmpeg in `create-pull-request`, is not a stack: the skill can name it, and says what to do when a repository does not have it.
- **The folder name and the skill's `name` are the same.**
- **A file that a skill links to lives inside its own folder**, with a relative link (`references/template.md`). Never link into the folder of another skill: a skill must make sense alone.
- **Hooks and output styles get a plugin of their own,** because people turn them on and off apart from the skills.
- **The README lists every plugin and every skill.** A plugin has the description of its marketplace entry. A skill has one short sentence that says when to use it ("You want to…"). Its frontmatter holds the full description that the agent reads.

## Why

One copy of each skill means no copy can drift. Plugins by topic keep installs to a few commands, and a hook or a style stays a separate decision.

**Enforced by:** `claude plugin validate .`; the rest is checked in review.
