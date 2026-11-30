<p align="center">
  <img src="https://raw.githubusercontent.com/JorgeCostaMacia/agent-harness/main/assets/social-preview.png" width="100%" alt="agent-harness" />
</p>

# agent-harness

Curated agent skills and workflows for AI coding agents — installable as a Claude Code plugin marketplace ([agentskills.io](https://agentskills.io) standard).

Each skill lives as its own plugin under `plugins/`, so you can install only what you need. The stack-agnostic skills (`ddd`, `testing`, `logging`, `messaging`…) hold the principles; each `-dotnet` skill is their .NET realization and declares a `dependencies` entry on them, so installing a `-dotnet` skill enables the principles it builds on.

## Available plugins

| Plugin | Description |
| --- | --- |
| [gitflow](plugins/gitflow) | A GitFlow workflow for branches and releases: feature/bugfix/release/hotfix start and finish, SemVer tags, default merge messages, commit identity, and the phased-publish caveat. |
| [git-workflow](plugins/git-workflow) | A pull-request workflow on two long-lived branches, main and develop: features, bugfixes and hotfixes enter through pull requests, a release is a pull request from develop to main, squash into the branches and merge commits between them, SemVer tags on main, the hotfix back-merge, what an agent may do on shared branches, and the one-time repository settings. |
| [git-commit](plugins/git-commit) | Git commits in the Conventional Commits format: one commit per logical change, the co-author trailer of the agent that made it, and the safety rules (no secrets staged, no --no-verify, no amend, no force push, never a commit on main or develop). |
| [changelog](plugins/changelog) | How a repository keeps its changelog: one CHANGELOG.md listing, newest first, only what a consumer has to act on (majors, behavior changes, new requirements), written on the release branch with the version bump, while README and AGENTS describe the present and carry no history. |
| [create-pull-request](plugins/create-pull-request) | How a pull request is opened and kept up to date: the base branch the workflow names, a Conventional Commits title, the body built from a template (why, what changes, changelog, evidence, verification, complexity, deploy steps, rollback, authorship), before/after evidence and Mermaid diagrams, the agent label and the assignee, and rewriting the body after every push. |
| [create-backlog](plugins/create-backlog) | Turn an idea into a backlog of one-line user stories and create it as GitHub issues where only the repository's own people can write (the repo itself when private, a private backlog repo when the code is public): a parent issue with the goal and the expensive decisions, one native sub-issue per story, real dependencies only, a duplicate check before creating, and nothing created before the person approves the list. |
| [openspec-setup](plugins/openspec-setup) | Set up or update OpenSpec in a repository: check the CLI, run openspec init for Claude Code with project scope, and write openspec/config.yaml with the repo context and lines that point each artifact to the create-plan and implement-plan-phase skills, on the built-in spec-driven schema. |
| [openspec-create-spec-from-code](plugins/openspec-create-spec-from-code) | Write the OpenSpec specs of behavior that already exists in the code, scoped to what is about to change: read-only subagents gather the evidence from code and tests, only behavior that was meant and works goes in, doubtful cases are asked in one round, and likely bugs and drift are reported with a ready /create-plan line instead of being specified. |
| [create-plan](plugins/create-plan) | Plan a change before any code: explore with read-only subagents, agree the contracts and phases, then write the plan as an OpenSpec change when the repo has OpenSpec, or as a plan file when it does not. Goal and out of scope, behavior-only requirements, decisions, contracts by type, a test strategy, and vertical phases that each end in verification, approved by the person. |
| [implement-plan-phase](plugins/implement-plan-phase) | Implement the next phase of an approved plan, from an OpenSpec change or a plan file: the test list approved before any code, test first with the expected value from the plan, the points where the agent stops and asks, and the end of each phase with its checks, commit, pull request title choices and a stop, archiving the plan with the last phase. |
| [code-style-md](plugins/code-style-md) | How Markdown is written in every repository, whatever the stack and its tools: one paragraph per line, never wrapped by hand and with no forced breaks; no trailing whitespace; code spans for everything literal and bold kept rare; fenced code blocks with their language and commands without a prompt; relative links inside the repo; small tables for comparisons only; sentence-case headings, alerts, Mermaid diagrams, and HTML only where Markdown cannot; and reflowing an existing repo once. |
| [simplified-technical-spanish](plugins/simplified-technical-spanish) | Clear, brief technical Spanish, following the same principles as simplified-technical-english. Today it holds the output style "Simplified Technical Spanish" for the conversation: the result first, short sentences in the active voice, one word per concept, the team's technical terms kept in English, no chained gerunds, and code and literals untouched. It keeps the coding instructions. |
| [create-rule](plugins/create-rule) | Turn a convention into a rule that fails fast: agree it with the person, join the repo's existing check, pick the cheapest tool that covers it (compiler or formatter setting, built-in lint rule, banned-API list, plugin, custom rule, convention test), make it an error with a baseline that only shrinks, record it in docs/ with an Enforced by line, and write only a doc when no tool can check it. |
| [simplified-technical-english](plugins/simplified-technical-english) | How to write English prose in a repository, following the principles of ASD-STE100 Simplified Technical English: one word per meaning, no idioms, short sentences in the active voice, simple tenses, the condition before the instruction, numbered steps and warnings before the step, with code and literals untouched. For pull requests, commits, READMEs, AGENTS.md, docs, skills, issues and changelogs. |
| [solid](plugins/solid) | Transversal software-engineering principles: SOLID, simple design, clean code, code smells and complexity management — applied with judgment, not dogma. |
| [pnpm](plugins/pnpm) | Package-management baseline for any Node.js work: pnpm 12 with dependency build scripts denied unless reviewed (allowBuilds), a strict 3-day minimum release age, no exotic transitive sources, pinned package manager and Node 26, frozen lockfile in CI, no one-off dlx/npx downloads, and the Prettier baseline every Node repo formats with (120 columns, single quotes, Markdown one paragraph per line). |
| [agent-guards](plugins/agent-guards) | PreToolUse hooks that stop an agent before it breaks the repo rules or leaks data: no push, commit or deletion on main or develop, no force push, --no-verify or amend, no removal of release tags, no one-off npx or dlx downloads, no publishing by hand, no reading or staging secrets and credential files, no printing the GitHub token, and no download piped into a shell, including inside $( ). Uploads and other data leaving the machine, discarding work, recursive deletes, merging a pull request and global git configuration ask the person first. |
| [astro](plugins/astro) | How a static website is built with Astro and served as plain files: clean URLs with real redirects, scoped CSS in cacheable files, custom elements, a strict hash-based CSP, build-time configuration, self-hosted fonts, images sized to their boxes, SEO and JSON-LD, languages, content link tests, the server's headers and caching whatever the server, and testing on the real domain before the DNS moves. |
| [clean-architecture](plugins/clean-architecture) | Clean architecture layering with hexagonal (ports & adapters) boundaries, stack-agnostic and canon-anchored: the four layers inside each bounded context, the inward dependency rule, ports for external capabilities, and the name mapping to Evans, Uncle Bob, Microsoft and Jason Taylor. |
| [clean-architecture-dotnet](plugins/clean-architecture-dotnet) | The .NET realization of clean architecture: one project per module with its four layer folders, internal by default with one public *Context per module, the static Add<Module>Context / Map<Module>…Context composition, the host as composition only (ProgramBuilder / ProgramApplication), the published Contracts and Query and the internal Shared kernels, and the composition test. *(depends on `clean-architecture`)* |
| [ddd](plugins/ddd) | Tactical Domain-Driven Design, stack-agnostic and canon-anchored: ubiquitous language, aggregates, factories & hydration, value objects, validation principles, per-aggregate data accessors, domain events and domain errors. |
| [ddd-dotnet](plugins/ddd-dotnet) | The .NET realization of tactical DDD: the JorgeCostaMacia.DDD.* base types, value objects with their four factories and Convert, no coercion or defaults, aggregates (From cascades, Create seals), the exception family with fixed codes, events collected on the root, and one DbContext per aggregate as its accessor. *(depends on `ddd`, `validation-dotnet`)* |
| [validation-dotnet](plugins/validation-dotnet) | The .NET realization of validation with FluentValidation, for anything that gets validated: one validator and one exception per validated thing, per-call validators from DI or static Create() chains, composition with Include/SetValidator, every rule evaluated (no Cascade), rule and message conventions, optional boundary validators, and use-case preconditions in Application. *(depends on `ddd`)* |
| [testing](plugins/testing) | Testing principles and the pragmatic TDD loop, stack-agnostic and canon-anchored: done means tested, the test pyramid, one test file per unit, names as specification, AAA and independence, classicist test doubles, behavior over implementation, and rule coverage over line coverage. |
| [testing-dotnet](plugins/testing-dotnet) | The .NET realization of the testing principles: xUnit v3 on Microsoft.Testing.Platform, test project layout and shared props, InternalsVisibleTo, naming, TestContext cancellation (xUnit1051), Testcontainers fixtures built from the repo's own scripts, test-data helpers, the clock, the host composition test, WebApplicationFactory host tests with hand-written fakes, and running the suites. *(depends on `testing`)* |
| [logging](plugins/logging) | Application logging principles for any stack: the message as a fixed grouping key, all variable data as structured properties, the level as the outcome, correlation in every scope, a failure logged once where it is handled, and observability over log volume. |
| [logging-dotnet](plugins/logging-dotnet) | The .NET realization of the logging principles with Serilog: GetType().Name as the message, LogContext properties (a using per property for one statement, a PushProperties helper per class for a reused set), destructured payloads, the exception first in LogError, correlation properties in every scope, the pipeline packages, and minimum levels in configuration. *(depends on `logging`)* |
| [messaging](plugins/messaging) | Asynchronous messaging principles for any stack and broker: commands vs events, contracts with the major in the topic, every message assumed duplicated and out of order, the version in the data with a strict newer-wins guard, optimistic concurrency on the write, retries owned by the broker, and malformed messages parked, not retried. |
| [bus-dotnet](plugins/bus-dotnet) | The .NET realization of the messaging principles with the JorgeCostaMacia.Bus family, for every transport: Command/Event records with their two constructors, thin CommandHandler/EventSubscriber adapters, Send/Publish with the incoming transport, the standard retry ladder with ValidationException excluded, retries parked in Quartz and run by a separate jobs worker, routes and the producer/admin/consumer maps. *(depends on `messaging`)* |
| [bus-kafka-dotnet](plugins/bus-kafka-dotnet) | How the services use the Kafka transport of the JorgeCostaMacia.Bus family: the topic as the route with the contracts major, partitions declared per service in the admin map, no message key on purpose, the consumer group as a stable contract named after the handler, parked messages in .error, and one broker user per service. *(depends on `bus-dotnet`)* |
| [efcore-dotnet](plugins/efcore-dotnet) | EF Core conventions for any provider: value objects as ComplexProperty over .Value, keys, explicit column names, a column date kind stated in the mapping, != null in expression trees, sargable half-open date ranges, the token on every call and the FindAsync trap, scoped contexts, and the schema built from the real scripts. |
| [efcore-postgres-dotnet](plugins/efcore-postgres-dotnet) | EF Core on PostgreSQL with Npgsql: xmin as a shadow row version for optimistic concurrency, the legacy timestamp switch with timestamp without time zone kept on purpose, microsecond precision, the database collation, one schema per layer, and indexes only on foreign keys. *(depends on `efcore-dotnet`)* |
| [code-style-dotnet](plugins/code-style-dotnet) | How C# is written, enforced as build errors: explicit types (no var, no target-typed new(), no collection expressions) as a stated departure from Microsoft's defaults, braces always, a 120-column width with all-or-nothing wrapping and growing lists kept vertical, naming and modifier conventions, is null outside expression trees, comments only where the code cannot speak, CRLF, dotnet format before committing, and no NoWarn or pragma. |
| [build-dotnet](plugins/build-dotnet) | How a .NET repository is built, versioned and restored: the three-tier Directory.Build.props, one VersionPrefix per repo and the separately released piece that keeps its own, Central Package Management, a three-day minimum age for third-party versions, the NuGet vulnerability audit as a build gate, global.json, packing metadata for libraries, and a NuGet configuration without credentials. |

## Install

In Claude Code:

```
/plugin marketplace add JorgeCostaMacia/agent-harness
/plugin install gitflow@jorgecostamacia-agent-skills
```

Then `/skills` to view, and invoke with `/gitflow`.

What an update asks of you, when it asks anything, is in [CHANGELOG.md](CHANGELOG.md). Update on demand:

```
/plugin marketplace update jorgecostamacia-agent-skills
```

## Layout

```
.claude-plugin/marketplace.json   # marketplace manifest (lists the plugins)
plugins/
  gitflow/
    .claude-plugin/plugin.json    # plugin manifest: name, description, version (lockstep), author, dependencies
    SKILL.md                      # the skill
```

To add a new skill: create `plugins/<name>/` with its `SKILL.md` and its `plugin.json` (every plugin carries the release's version, and a `-dotnet` skill declares `dependencies` on the generic skills it builds on), add an entry to `marketplace.json`, and a row to the table above. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE).
