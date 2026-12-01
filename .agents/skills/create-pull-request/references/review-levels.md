# Review levels

How hard a pull request is to review, used when the repository has no `REVIEW.md` of its own. The highest level any criterion reaches is the pull request's level. A repository copies this file to its root as `REVIEW.md` to change it.

## High

Someone else has to act, or a mistake reaches data or other systems.

- A published contract changes: a public API, a message or event, a package's public types, a topic.
- The database schema changes, or a migration or backfill changes data.
- Authentication, authorization, secrets or the handling of personal data change.
- The deployment, the CI pipeline or the infrastructure change.
- Behavior changes in a path many others depend on (a shared library, the message bus, a scheduled job).

## Medium

New behavior that stays inside the repository.

- A new endpoint, use case, message handler, job or screen.
- A change of behavior in an existing feature.
- A new dependency.
- A change to how people or agents work in the repository. For example: its `AGENTS.md` rules, its conventions in `docs/`, its OpenSpec setup or config, or its pull request or issue templates.

## Low

Nothing a user or another system can notice.

- Documentation, comments, tests only.
- A refactor that keeps the behavior, proved by unchanged tests.
- A patch dependency update, formatting.
