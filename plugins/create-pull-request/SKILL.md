---
name: create-pull-request
description: >-
  How a pull request is opened and kept up to date: the base branch the
  workflow names, a Conventional Commits title, the body built from a template
  (why, what changes, changelog, evidence, verification, complexity, deploy
  steps, rollback, authorship), evidence that shows the change before and after
  (outputs, screenshots, short videos, Mermaid diagrams), the agent label and
  the assignee, and rewriting the body after every push. Use it before creating
  or editing a pull request and after pushing to a branch that has one open.
---

# Pull requests

A pull request is read by someone who did not write the change and may not run it. Its body has to let them decide from the page: why the change exists, what it does, what proves it works, how risky it is and how to undo it.

## The account that opens it

Before anything else, check that the active `gh` account can push to the repository:

```bash
gh api user --jq .login
gh api repos/{owner}/{repo} --jq .permissions.push
```

When it cannot (a person with one account for work and another for personal repositories, for example), stop and ask the person to switch with `gh auth switch --user <login>`, and tell them the switch applies to every session and terminal on the machine until they switch back. Never borrow another account's token to get around it.

The same account is the one named in the authorship and assigned with `@me`.

## Base branch

The base is the branch that the repo's workflow names for this kind of branch; the repo's `AGENTS.md` says which workflow it follows. Never open a pull request against a branch the workflow does not name, and ask when it is not clear.

## Title

The title is a Conventional Commit, `type(scope): summary`, written like the repo's commit messages. A squash merge turns it into the commit on the base branch, so it obeys the same rules. When the repo limits the scopes (a CI check, a config file), use one of its scopes.

## Label and assignee

- Only when the repo already has `agent:*` labels (`gh label list --search agent:`), an agent that opens the pull request adds the one with its own name (`agent:claude`, `agent:cursor`…). A repo without them gets none, and nothing needs saying. A person working without an agent adds none.
- Assign it to the person who directed the work. With that person's own `gh` credentials, that is `--assignee @me`. With a bot account, use the username of whoever gave the task if it is known. Never guess a username.

## Body

Write it in plain English: short sentences, active voice, the same word for the same thing every time, no idioms. Code, commands and identifiers stay exactly as they are.

1. Take the repo's `.github/pull_request_template.md`, or [`references/template.md`](references/template.md) when the repo has none. `gh pr create --body` ignores the repo's template, so always build the body from the file.
2. Copy it to a temporary file outside the repo and fill it from the diff and from the session.
3. Remove the HTML comments and the optional sections that do not apply.
4. Pass it with `--body-file`.

### What each section holds

- **Why.** The problem or the goal, not the solution, in one to three sentences. Link the issue when there is one.
- **What changes.** Two to five bullets with what a reviewer cannot see quickly in the diff: decisions, trade-offs, side effects. Never the list of commits.
- **Changelog.** What whoever consumes or deploys the repo has to do because of this change: a new required setting, a migration, a renamed id, a removed endpoint. "None." when there is nothing to do. The section is never removed: the release collects these sections into the changelog entry.
- **Evidence.** See below.
- **How it was verified.** The commands that were run and their actual result, the manual checks, and what was not checked. Never list a check that was not done.
- **Complexity.** One line: low, medium or high, and the reason (`medium · a new message handler and a table`). It measures how hard the change is to review. Take the levels from the repo's `REVIEW.md`; when it has none, from [`references/review-levels.md`](references/review-levels.md). Name the criterion that sets the level, and take the highest one that applies.
- **Deploy steps.** Only when someone has to do something by hand to ship it (a query, a flag, a setting, an external service); otherwise remove it. Numbered checkboxes in the order to run them, each saying when (before merging, after deploying), where, and the exact command or value. Only whoever runs a step checks its box.
- **Rollback.** How to undo it in production, in order. "Revert this pull request." when that is enough. When the change touches state outside the code (migrations, backfills, flags, queues, scheduled jobs, published messages), each step with the exact name or command and what data is lost or kept, read from the diff, never guessed. Say what cannot be undone and what to do instead.
- **Authorship.** One sentence: the tool, the model and its version, and who directed the work (`Claude Code with Claude Opus 5.5, directed by Jane Doe (@janedoe).`). With the person's own credentials, `gh api user` gives the name and login. When a comment, an issue or a scheduled task started it, name the person behind it and link the origin. When no person is behind it, say what triggered it. Never write "the user".

## Evidence

The evidence shows the change that "Why" describes, before and after, so the reviewer sees it without running anything. For a fix, the "before" with the failure matters most.

- Open the section with one line saying where each side comes from: the base commit, the branch, the environment and the shared input.
- Main change first, then the edge cases. One `###` block per thing to prove, with a sentence saying what to look at.
- Pick the form for the kind of change; one pull request can need several:
  - **Behavior without a screen** (an endpoint, a message handler, a job, a command): the same input on both sides and each side's output in code blocks, trimmed to the fields that matter.
  - **Visual change:** screenshots of both sides with the same viewport and the same crop, in a before/after table.
  - **A flow of several steps:** a short video or GIF with a visible pointer, under 60 seconds, with a sentence above it listing its steps.
  - **Architecture change** (who calls whom, a routing decision, the order of calls, module dependencies): before and after Mermaid diagrams, as [`references/diagrams.md`](references/diagrams.md) says. They complement the other evidence; they never replace it.
- Remove the section only when nothing can be observed outside the tests and the architecture does not change (config, CI, docs, tests, a refactor inside one component).
- Evidence files go in a temporary folder, never in the repo.

### Attaching files

`gh pr create`, `gh pr edit` and `gh pr comment` upload files with `--attach` (gh 2.99 or later, GitHub.com only). A local path in the body that matches an attached file is replaced with its URL; a file with no reference is appended at the end. Use the same absolute path in both. Afterwards open the pull request and check that no local path is left and that every diagram renders.

## After every push

When the branch has an open pull request (`gh pr view --json number,body`), rewrite its body so it describes the whole pull request as it is now, compared with `git diff origin/<base>...HEAD`: what changes, changelog, evidence, verification, complexity, deploy steps and rollback. Keep the boxes someone already checked, and add the people who joined to the authorship. Never append a "since last review" list, and do not touch the label or the assignees. Apply it with `gh pr edit --body-file`.
