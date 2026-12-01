# Review levels

How hard a pull request in this repository is to review. The highest level any criterion reaches is the pull request's level.

## High

Something changes for everyone who has the plugins installed.

- A rule that an agent must follow changes in a way that can break how people already work. For example, a hook blocks or allows something new, or a git skill changes branches, merges or releases.
- Code in a plugin changes (hook scripts and their tests).
- The marketplace manifest, the plugin versions or the release process change.

## Medium

A new skill, or an existing skill that changes what it tells the agent to do.

- A new skill or plugin.
- A change of rules inside an existing skill.
- A new convention in `docs/`.

## Low

Nothing changes in what an agent does.

- Wording, examples, typos, links in a skill or a doc.
- README, CONTRIBUTING or assets.
