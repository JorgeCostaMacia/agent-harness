# Changelog

What someone who installs these skills has to act on, newest first. Versions that only refined what a skill says are not listed.

## 3.0.1

`agent-guards` blocks more and asks more. `rm -r` and `Remove-Item -Recurse` now ask, and so do `gh` comments, edits, labels, releases and repository settings. In the modes that never ask, those calls are blocked. Reading `.envrc` and printing a variable whose name holds `TOKEN`, `SECRET` or `PASSWORD` are blocked.

## 3.0.0

Each skill was a plugin of its own. Uninstall the per-skill plugins of this marketplace. Install `git`, `planning` (which depends on `git`) and `writing` for the skills, `agent-guards` for the hooks and `simplified-technical-spanish` for the output style, as you need them. The skills keep their names, except `code-style-md`, which is now `markdown`: a repo whose `AGENTS.md` or docs name `code-style-md` names `markdown` instead.

The skills for how code is written (`solid`, `clean-architecture`, `ddd`, `testing`, `logging`, `messaging`, every `-dotnet` skill, `pnpm` and `astro`) moved to [code-harness](https://github.com/JorgeCostaMacia/code-harness). Add `JorgeCostaMacia/code-harness` and install its plugins from `jorgecostamacia-code-skills`.

`openspec-setup` installs the `spec-plan` schema: lean specs and one `plan.md` for each change, implemented one phase per pull request. A repo set up before keeps `spec-driven` until `openspec-setup` runs again in it. Finish its changes in progress first.

`agent-guards` is new. Once installed, it blocks commits, pushes and merges on main and develop, force pushes, amends, one-off downloads, publishing by hand, environment dumps, and reads of secret and credential files, `appsettings*.json`, `launchSettings.json` and `nuget.config` included. It asks before uploads, `gh` writes, discarding work and recursive deletes. In the modes that never ask, it blocks what it would ask.

## 2.0.0

Every .NET skill is renamed from `-net` to `-dotnet`, like the library repositories (`build-net` is `build-dotnet`, `ddd-net` is `ddd-dotnet`, `bus-net` is `bus-dotnet`, `bus-kafka-net` is `bus-kafka-dotnet`…; the stack-agnostic skills keep their names). Uninstall the `-net` plugins and install the `-dotnet` ones. The skills now point at the libraries' new repositories and package ids: the domain building blocks are `JorgeCostaMacia.DDD.*` (ddd-dotnet), and Quartz, Serilog and each bus transport have a repository of their own (quartz-dotnet, serilog-dotnet, bus-dotnet, bus-kafka-dotnet, bus-rabbitmq-dotnet).
