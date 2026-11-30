<p align="center">
  <img src="https://raw.githubusercontent.com/JorgeCostaMacia/agent-harness/main/assets/social-preview.png" width="100%" alt="agent-harness" />
</p>

# agent-harness

Curated agent skills and workflows for AI coding agents — installable as a Claude Code plugin marketplace ([agentskills.io](https://agentskills.io) standard).

Every skill lives once, in `.agents/skills/`, and the marketplace groups them into a few plugins you install by topic. The stack-agnostic skills (`ddd`, `testing`, `logging`, `messaging`…) hold the principles; each `-dotnet` skill is their .NET realization, and the `dotnet` plugin depends on `principles`, so installing it brings the principles it builds on. Agents that read `.agents/skills/` directly, such as Cursor, can use the same skills without the marketplace.

## Plugins

| Plugin | What it holds |
| --- | --- |
| `workflow` | How work moves from idea to release: branches and releases (git-workflow, gitflow), commits, pull requests, changelog, a user-story backlog in GitHub issues, plans and phase-by-phase implementation with or without OpenSpec, OpenSpec setup and specs from existing code, turning corrections into rules, and simplified technical English for every text in a repo. |
| `principles` | Stack-agnostic engineering principles: SOLID and simple design, clean architecture with hexagonal boundaries, tactical DDD, testing and the TDD loop, logging, asynchronous messaging, and how Markdown is written. |
| `dotnet` | The .NET realization of the principles: build, versioning and restore, the C# code style enforced as build errors, clean architecture, DDD building blocks and validation, testing, logging with Serilog, messaging with the JorgeCostaMacia.Bus family and Kafka, and EF Core on PostgreSQL. |
| `node` | Node.js work: pnpm with supply-chain hardening (reviewed build scripts, minimum release age, no one-off downloads) and static websites built with Astro. |
| `agent-guards` | PreToolUse hooks that stop an agent before it breaks the repo rules or leaks data: no push, commit or deletion on main or develop, no force push, --no-verify or amend, no removal of release tags, no one-off npx or dlx downloads, no publishing by hand, no reading or staging secrets and credential files, no printing the GitHub token, and no download piped into a shell. Uploads, discarding work, recursive deletes, merges and account switches ask first, and are blocked in modes that never ask. |
| `simplified-technical-spanish` | The output style "Simplified Technical Spanish": answers in clear, brief technical Spanish with the result first, short sentences in the active voice, one word per concept, the team's technical terms kept in English, no chained gerunds, and code and literals untouched. It keeps the coding instructions. |

### Skills in `workflow`

| Skill | Description |
| --- | --- |
| [git-workflow](.agents/skills/git-workflow/SKILL.md) | A pull-request workflow on two long-lived branches, main and develop: features, bugfixes and hotfixes enter through pull requests, a release is a pull request from develop to main, squash into the branches and merge commits between them, SemVer tags on main, the hotfix back-merge, what an agent may do on shared branches, and the one-time repository settings. |
| [gitflow](.agents/skills/gitflow/SKILL.md) | A GitFlow workflow for branches and releases: feature/bugfix/release/hotfix start and finish, SemVer tags, default merge messages, commit identity, and the phased-publish caveat. |
| [git-commit](.agents/skills/git-commit/SKILL.md) | Git commits in the Conventional Commits format: one commit per logical change, the co-author trailer of the agent that made it, and the safety rules (no secrets staged, no --no-verify, no amend, no force push, never a commit on main or develop). |
| [create-pull-request](.agents/skills/create-pull-request/SKILL.md) | How a pull request is opened and kept up to date: the base branch the workflow names, a Conventional Commits title, the body built from a template (why, what changes, changelog, evidence, verification, complexity, deploy steps, rollback, authorship), before/after evidence and Mermaid diagrams, the agent label and the assignee, and rewriting the body after every push. |
| [changelog](.agents/skills/changelog/SKILL.md) | How a repository keeps its changelog: one CHANGELOG.md listing, newest first, only what a consumer has to act on (majors, behavior changes, new requirements), written on the release branch with the version bump, while README and AGENTS describe the present and carry no history. |
| [create-backlog](.agents/skills/create-backlog/SKILL.md) | Turn an idea into a backlog of one-line user stories and create it as GitHub issues where only the repository's own people can write (the repo itself when private, a private backlog repo when the code is public): a parent issue with the goal and the expensive decisions, one native sub-issue per story, real dependencies only, a duplicate check before creating, and nothing created before the person approves the list. |
| [create-plan](.agents/skills/create-plan/SKILL.md) | Plan a change before any code: explore with read-only subagents, agree the contracts and phases, then write the plan as an OpenSpec change when the repo has OpenSpec, or as a plan file when it does not. Goal and out of scope, behavior-only requirements, decisions, contracts by type, a test strategy, and vertical phases that each end in verification, approved by the person. |
| [implement-plan-phase](.agents/skills/implement-plan-phase/SKILL.md) | Implement the next phase of an approved plan, from an OpenSpec change or a plan file: the test list approved before any code, test first with the expected value from the plan, the points where the agent stops and asks, and the end of each phase with its checks, commit, pull request title choices and a stop, archiving the plan with the last phase. |
| [openspec-setup](.agents/skills/openspec-setup/SKILL.md) | Set up or update OpenSpec in a repository: check the CLI, run openspec init for Claude Code with project scope, and write openspec/config.yaml with the repo context and lines that point each artifact to the create-plan and implement-plan-phase skills, on the built-in spec-driven schema. |
| [openspec-create-spec-from-code](.agents/skills/openspec-create-spec-from-code/SKILL.md) | Write the OpenSpec specs of behavior that already exists in the code, scoped to what is about to change: read-only subagents gather the evidence from code and tests, only behavior that was meant and works goes in, doubtful cases are asked in one round, and likely bugs and drift are reported with a ready /create-plan line instead of being specified. |
| [create-rule](.agents/skills/create-rule/SKILL.md) | Turn a convention into a rule that fails fast: agree it with the person, join the repo's existing check, pick the cheapest tool that covers it (compiler or formatter setting, built-in lint rule, banned-API list, plugin, custom rule, convention test), make it an error with a baseline that only shrinks, record it in docs/ with an Enforced by line, and write only a doc when no tool can check it. |
| [simplified-technical-english](.agents/skills/simplified-technical-english/SKILL.md) | How to write English prose in a repository, following the principles of ASD-STE100 Simplified Technical English: one word per meaning, no idioms, short sentences in the active voice, simple tenses, the condition before the instruction, numbered steps and warnings before the step, with code and literals untouched. For pull requests, commits, READMEs, AGENTS.md, docs, skills, issues and changelogs. |

### Skills in `principles`

| Skill | Description |
| --- | --- |
| [solid](.agents/skills/solid/SKILL.md) | Transversal software-engineering principles: SOLID, simple design, clean code, code smells and complexity management — applied with judgment, not dogma. |
| [clean-architecture](.agents/skills/clean-architecture/SKILL.md) | Clean architecture layering with hexagonal (ports & adapters) boundaries, stack-agnostic and canon-anchored: the four layers inside each bounded context, the inward dependency rule, ports for external capabilities, and the name mapping to Evans, Uncle Bob, Microsoft and Jason Taylor. |
| [ddd](.agents/skills/ddd/SKILL.md) | Tactical Domain-Driven Design, stack-agnostic and canon-anchored: ubiquitous language, aggregates, factories & hydration, value objects, validation principles, per-aggregate data accessors, domain events and domain errors. |
| [testing](.agents/skills/testing/SKILL.md) | Testing principles and the pragmatic TDD loop, stack-agnostic and canon-anchored: done means tested, the test pyramid, one test file per unit, names as specification, AAA and independence, classicist test doubles, behavior over implementation, and rule coverage over line coverage. |
| [logging](.agents/skills/logging/SKILL.md) | Application logging principles for any stack: the message as a fixed grouping key, all variable data as structured properties, the level as the outcome, correlation in every scope, a failure logged once where it is handled, and observability over log volume. |
| [messaging](.agents/skills/messaging/SKILL.md) | Asynchronous messaging principles for any stack and broker: commands vs events, contracts with the major in the topic, every message assumed duplicated and out of order, the version in the data with a strict newer-wins guard, optimistic concurrency on the write, retries owned by the broker, and malformed messages parked, not retried. |
| [code-style-md](.agents/skills/code-style-md/SKILL.md) | How Markdown is written in every repository, whatever the stack and its tools: one paragraph per line, never wrapped by hand and with no forced breaks; no trailing whitespace; code spans for everything literal and bold kept rare; fenced code blocks with their language and commands without a prompt; relative links inside the repo; small tables for comparisons only; sentence-case headings, alerts, Mermaid diagrams, and HTML only where Markdown cannot; and reflowing an existing repo once. |

### Skills in `dotnet`

| Skill | Description |
| --- | --- |
| [build-dotnet](.agents/skills/build-dotnet/SKILL.md) | How a .NET repository is built, versioned and restored: the three-tier Directory.Build.props, one VersionPrefix per repo and the separately released piece that keeps its own, Central Package Management, a three-day minimum age for third-party versions, the NuGet vulnerability audit as a build gate, global.json, packing metadata for libraries, and a NuGet configuration without credentials. |
| [code-style-dotnet](.agents/skills/code-style-dotnet/SKILL.md) | How C# is written, enforced as build errors: explicit types (no var, no target-typed new(), no collection expressions) as a stated departure from Microsoft's defaults, braces always, a 120-column width with all-or-nothing wrapping and growing lists kept vertical, naming and modifier conventions, is null outside expression trees, comments only where the code cannot speak, CRLF, dotnet format before committing, and no NoWarn or pragma. |
| [clean-architecture-dotnet](.agents/skills/clean-architecture-dotnet/SKILL.md) | The .NET realization of clean architecture: one project per module with the layer folders it needs, internal by default with one public *Context per module, the static Add<Module>Context / Map<Module>…Context composition, the host as composition only (ProgramBuilder / ProgramApplication), the published Contracts and Query and the internal Shared kernels, and the composition test. *(depends on `clean-architecture`)* |
| [ddd-dotnet](.agents/skills/ddd-dotnet/SKILL.md) | The .NET realization of tactical DDD: the JorgeCostaMacia.DDD.* base types, value objects with their four factories and Convert, no coercion or defaults, aggregates (From cascades, Create seals), the exception family with fixed codes, events collected on the root, and one DbContext per aggregate as its accessor. *(depends on `ddd`, `validation-dotnet`)* |
| [validation-dotnet](.agents/skills/validation-dotnet/SKILL.md) | The .NET realization of validation with FluentValidation, for anything that gets validated: one validator and one exception per validated thing, per-call validators from DI or static Create() chains, composition with Include/SetValidator, every rule evaluated (no Cascade), rule and message conventions, optional boundary validators, and use-case preconditions in Application. *(depends on `ddd`)* |
| [testing-dotnet](.agents/skills/testing-dotnet/SKILL.md) | The .NET realization of the testing principles: xUnit v3 on Microsoft.Testing.Platform, test project layout and shared props, InternalsVisibleTo, naming, TestContext cancellation (xUnit1051), Testcontainers fixtures built from the repo's own scripts, test-data helpers, the clock, the host composition test, WebApplicationFactory host tests with hand-written fakes, and running the suites. *(depends on `testing`)* |
| [logging-dotnet](.agents/skills/logging-dotnet/SKILL.md) | The .NET realization of the logging principles with Serilog: GetType().Name as the message, LogContext properties (a using per property for one statement, a PushProperties helper per class for a reused set), destructured payloads, the exception first in LogError, correlation properties in every scope, the pipeline packages, and minimum levels in configuration. *(depends on `logging`)* |
| [bus-dotnet](.agents/skills/bus-dotnet/SKILL.md) | The .NET realization of the messaging principles with the JorgeCostaMacia.Bus family, for every transport: Command/Event records with their two constructors, thin CommandHandler/EventSubscriber adapters, Send/Publish with the incoming transport, the standard retry ladder with ValidationException excluded, retries parked in Quartz and run by a separate jobs worker, routes and the producer/admin/consumer maps. *(depends on `messaging`)* |
| [bus-kafka-dotnet](.agents/skills/bus-kafka-dotnet/SKILL.md) | How the services use the Kafka transport of the JorgeCostaMacia.Bus family: the topic as the route with the contracts major, partitions declared per service in the admin map, no message key on purpose, the consumer group as a stable contract named after the handler, parked messages in .error, and one broker user per service. *(depends on `bus-dotnet`)* |
| [efcore-dotnet](.agents/skills/efcore-dotnet/SKILL.md) | EF Core conventions for any provider: value objects as ComplexProperty over .Value, keys, explicit column names, a column date kind stated in the mapping, != null in expression trees, sargable half-open date ranges, the token on every call and the FindAsync trap, scoped contexts, and the schema built from the real scripts. |
| [efcore-postgres-dotnet](.agents/skills/efcore-postgres-dotnet/SKILL.md) | EF Core on PostgreSQL with Npgsql: xmin as a shadow row version for optimistic concurrency, the legacy timestamp switch with timestamp without time zone kept on purpose, microsecond precision, the database collation, one schema per bounded context, and indexes only on foreign keys. *(depends on `efcore-dotnet`)* |

### Skills in `node`

| Skill | Description |
| --- | --- |
| [pnpm](.agents/skills/pnpm/SKILL.md) | Package-management baseline for any Node.js work: pnpm 12 with dependency build scripts denied unless reviewed (allowBuilds), a strict 3-day minimum release age, no exotic transitive sources, pinned package manager and Node 26, frozen lockfile in CI, no one-off dlx/npx downloads, and the Prettier baseline every Node repo formats with (120 columns, single quotes, Markdown one paragraph per line). |
| [astro](.agents/skills/astro/SKILL.md) | How a static website is built with Astro and served as plain files: clean URLs with real redirects, scoped CSS in cacheable files, custom elements, a strict hash-based CSP, build-time configuration, self-hosted fonts, images sized to their boxes, SEO and JSON-LD, languages, content link tests, the server's headers and caching whatever the server, and testing on the real domain before the DNS moves. |

## Install

In Claude Code, add the marketplace once, then install the plugins you want:

```text
/plugin marketplace add JorgeCostaMacia/agent-harness
/plugin install workflow@jorgecostamacia-agent-skills
/plugin install principles@jorgecostamacia-agent-skills
/plugin install dotnet@jorgecostamacia-agent-skills
/plugin install node@jorgecostamacia-agent-skills
/plugin install agent-guards@jorgecostamacia-agent-skills
/plugin install simplified-technical-spanish@jorgecostamacia-agent-skills
```

Then `/skills` lists them. What an update asks of you, when it asks anything, is in [CHANGELOG.md](CHANGELOG.md). Update on demand:

```text
/plugin marketplace update jorgecostamacia-agent-skills
```

## Layout

```text
.agents/skills/<skill>/SKILL.md     every skill, once, with its references/
hooks/<name>/                       a hooks plugin: hooks/hooks.json and the code it runs
output-styles/<name>/               an output-style plugin: output-styles/<name>.md
.claude-plugin/marketplace.json     the plugins: which skills, hooks and styles each one holds
```

To add a skill, a hook or a style, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE).
