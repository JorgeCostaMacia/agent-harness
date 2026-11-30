---
status: proposed
created: <YYYY-MM-DD>
story: <link to the issue or backlog story, or none>
---

# <Plan title>

## Goal

<!-- Why the change is necessary and what it changes for the people or systems that use the repo. -->

Out of scope:

- <!-- what this change does not do -->

## Behavior

<!-- One requirement per behavior, each with one Given/When/Then line. -->

- **<Requirement>:** The system SHALL <behavior>.
  - Given <context>, when <action>, then <outcome>.

## Decisions

<!-- Remove Decisions, Contracts and Tests when the change only follows an existing pattern. -->

- <!-- one line each, with the discarded alternative when it is not obvious -->

## Contracts

```text
<!-- public signatures only, grouped by type -->
```

## Tests

<!-- The suites and the behaviors each one proves. -->

- `<test suite>`: <behaviors>

## Phases

### 1. <Vertical slice>

<!-- What this phase delivers. -->

- [ ] 1.1 <task>
- [ ] 1.2 Run the build, the format check and the tests, and fix what fails.

### 2. <Vertical slice>

- [ ] 2.1 <task>
- [ ] 2.2 Run the build, the format check and the tests, and fix what fails.
