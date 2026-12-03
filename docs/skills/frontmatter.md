# Skill frontmatter

Every `SKILL.md` starts with a YAML frontmatter that holds `name`, `description`, `argument-hint` for a skill that takes an argument (`"<idea>"`, `"[change-id]"`) and, for a skill that changes things before asking, `disable-model-invocation: true`. Nothing else: author, license and version live in the plugin entries of `.claude-plugin/marketplace.json`.

```markdown
---
name: git-commit
description: >-
  Create git commits in the Conventional Commits format: one commit per logical
  change, the co-author trailer of the agent that made it, and the safety rules
  (no secrets staged, no --no-verify, no amend, no force push, never a commit on
  main, develop or a release/<major>.x branch). Use when the person asks to
  commit or to create a commit, and when a step of the work ends in a commit.
---
```

## Rules

- **`name`** is the name of the skill's folder in `.agents/skills/`: lowercase letters, digits and hyphens, 1 to 64 characters, no hyphen at the start, at the end or twice in a row.
  - A skill that **does something** when someone invokes it has its action as name, verb then object: `create-pull-request`, `create-rule`. When it belongs to a tool, the tool goes first: `openspec-setup`. A name that already reads as the command stays as it is: `git-commit`.
  - A skill that **describes how things are done** has its subject as name, a noun: `gitflow`, `changelog`. A family shares its prefix (`git-workflow`, `git-commit`).
- **`description`** says what the skill does and when to use it, with the words a person would say ("cut a release", "commit this"). The agent picks skills by this text alone, so a vague description is a skill that never runs. Keep it at 1,024 characters or fewer (the agentskills.io limit), as a folded block (`>-`) wrapped like YAML.
- **`disable-model-invocation: true`** only for a skill whose first steps change things without asking the person, such as setting up a repository. It then runs only when the person types it, and the agent cannot even suggest it. A skill that shows its plan and waits for approval before it changes anything (creating a backlog, writing specs) leaves the field out, so the agent can offer it when it fits. A skill that only states how something is done also leaves it out.

## Why

The name ties the folder, the plugin and the `/name` command together, so none of them drifts. The description is the only thing the agent reads before deciding to load a skill. A side-effect skill that the agent can start on its own may act before the person meant it to.

**Enforced by:** not enforced; checked in review.
