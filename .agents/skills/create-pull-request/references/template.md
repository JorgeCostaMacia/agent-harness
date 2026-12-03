## Why

<!-- The problem or the goal, in one to three sentences. Link the issue. -->

## What changes

<!-- Two to five bullets a reviewer needs and cannot see quickly in the diff. Not the commit list. -->

-

## Changelog

<!-- What whoever consumes or deploys the repository has to do because of this change. "None." when there is nothing to do. Never remove this section. -->

None.

## Evidence

<!-- Where each side comes from (base commit, branch, environment, input). Then one ### block for each thing to prove, with the main change first. Use outputs in code blocks, screenshots in a before/after table, a short video, or before/after Mermaid diagrams. Remove the section only when nobody can observe the change outside the tests. -->

| | Before | After |
| --- | --- | --- |
| | | |

## Verification

<!-- Commands run and their real result, manual checks, and what was not checked. -->

-

## Complexity

<!-- How hard it is to review, and why: "medium · a new message handler and a table". -->

**Level:** low / medium / high ·

## Deploy steps

<!-- Only when something has to be done by hand to ship it. Remove the section otherwise. One numbered checkbox per step, in order: when, where, and the exact command or value. -->

1. [ ] **Before merging:**
2. [ ] **After deploying:**

## Rollback

<!-- How to undo it in production, in order. "Revert this pull request." when that is enough. For migrations, flags, queues or published messages: each step with its exact name or command, and what data is lost or kept. -->

Revert this pull request.

## Authorship

<!-- One sentence: tool, model and version, and who directed the work. Never "the user". -->

<!-- A breaking change only: the last paragraph, "BREAKING CHANGE: <what breaks and what to do>". Remove this comment otherwise. -->
