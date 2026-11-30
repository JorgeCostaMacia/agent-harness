# Generic skills and stack skills

Two kinds of skill are kept apart on purpose: a **generic** skill states principles, or how a tool or process is used, for any stack; a **stack** skill (`-dotnet`) is how one stack realizes a generic skill.

## Rules

- A generic skill never names a `-dotnet` skill or a .NET type. It may mention another generic skill only when it cannot be understood without it; prefer saying where the answer comes from (the repo's `AGENTS.md`, its workflow) over naming a skill, so each skill stands alone.
- A `-dotnet` skill that realizes a generic one declares it in `plugin.json`: `"dependencies": ["testing"]`. Installing it then brings the principles it builds on.
- A `-dotnet` skill with no generic counterpart (`efcore-dotnet`, `code-style-dotnet`, `build-dotnet`) declares no dependency and may name other `-dotnet` skills.
- Library mechanics (what a `JorgeCostaMacia.*` package does inside) stay in that library's README. A skill says how the code uses the library.

## Why

A generic skill that names a stack, or another skill, breaks as soon as a repo uses a different stack or workflow. Keeping principles and realizations apart lets a new stack add its realizations without touching the principles.

**Enforced by:** not enforced; checked in review.
