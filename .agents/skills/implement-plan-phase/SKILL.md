---
name: implement-plan-phase
description: >-
  Implement the next phase of an approved plan, and only that phase: find the
  plan (an OpenSpec change or a plan file), get the test list approved before
  any code, work test first with the expected value from the plan, stop and ask
  at the points that need a person, and end the phase with its checks, its
  commit, its pull request and a stop. Archive the plan with the last phase.
  Use when the person asks to implement, continue or finish a planned change.
---

# Implement a plan phase

One run implements one phase. The next phase starts when the person asks for it, never on its own.

## 1. Find the plan and the phase

- **OpenSpec change:** `openspec list` shows the active changes. Read the change's tasks and take the first phase with unchecked tasks. Read `openspec instructions apply --change <change-id>` for the repo's context and guidance.
- **Plan file:** the newest `.agents/plans/*/plan.md` whose `status` is not `done`, or the one the person names. Take the first phase with unchecked tasks.
- When more than one plan is open and the person named none, ask which one.
- Read the repo's `AGENTS.md`. Its workflow says the branch to work on. Create the branch when you are not on one for this change.

## 2. The test list

List the tests that the phase needs: the name of each test and its level (acceptance, unit, contract). Show the list and wait until the person approves it. The approved list is the target of the phase.

## 3. Test first

- Write one failing test, then the least code that makes it pass, then the next test. Follow the repo's testing skills for names, files and levels.
- If a new type is necessary and no test can compile without it, write that type's whole test file first and see it fail. That counts as one step.
- Take the expected value of a test from the plan's scenario. Never take it from a run of the code.
- Refactor only when the tests pass, and never in the same commit as new behavior.

## 4. Stop and ask

Stop and ask the person when one of these happens:

- A design decision is not in the plan.
- The work seems to need something that the plan does not include.
- A test must change, be skipped or be deleted.
- Two attempts to make a test pass have failed.
- One step grows beyond about 50 lines or 3 files.

## 5. End of the phase

1. Run the repo's build, format check and tests, and fix what fails.
2. Check off the tasks of the phase in the plan.
3. Commit as the repo's commit conventions say.
4. Propose the title of the pull request, with up to two alternatives, and let the person choose. Then open the pull request for the phase as the repo's pull request conventions say.
5. Stop. Tell the person what the phase delivered, what you checked, and anything you decided on your own.

## 6. The last phase

- **OpenSpec change:** archive it in the pull request of its last phase, in the repository that holds the change, after the checks pass (`/openspec-archive-change`).
- **Plan file:** set its `status` to `done` in the same pull request.
- If some phases live in other repositories, someone merges them there first.
