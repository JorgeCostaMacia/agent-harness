---
name: build-dotnet
description: >-
  How a .NET repository is built, versioned and restored — the house
  conventions on top of MSBuild and NuGet. Use when creating a repo or a
  project, editing Directory.Build.props, Directory.Packages.props or a
  .csproj, adding or bumping a package, versioning a release, packing a
  library, configuring the private feed, or when a restore or a build fails
  on the audit gate. It encodes: the three-tier Directory.Build.props, one
  VersionPrefix per repo (and the separately released piece that keeps its
  own), Central Package Management, a three-day minimum age for third-party
  versions, the NuGet vulnerability audit as a build gate, global.json,
  packing metadata for libraries, and a nuget.config that holds no
  credentials.
---

# Building .NET repositories

The conventions every repo follows; how MSBuild itself works is the `dotnet-msbuild` skill's (from the dotnet/skills marketplace, not this one). Code style and its gates are `code-style-dotnet`'s.

## Directory.Build.props — three tiers

- **Root** — what every project shares:
  - the repo's identity (`Authors`, `Company`, `Copyright`, `RepositoryUrl`, `RepositoryType`) and the **`VersionPrefix`**;
  - `TargetFramework`, `ImplicitUsings`, `Nullable`, `AnalysisLevel latest`, `EnforceCodeStyleInBuild`, `TreatWarningsAsErrors`;
  - `IsPackable false` by default — a project packs only by saying so;
  - the vulnerability audit (below).
- **`src/`** — only where `src` packs (a library). It imports the root, then sets the package output: `GenerateDocumentationFile`, icon, readme, license, SourceLink (`Microsoft.SourceLink.GitHub`), symbols (`snupkg`), `Deterministic`, `ContinuousIntegrationBuild` on CI, and the files packed into every package. `GenerateDocumentationFile` is on for a library with outside consumers; a contracts repo turns it off on purpose (see `code-style-dotnet`).
- **`test/`** — imports the root, then the test settings (see `testing-dotnet`).
- Each lower tier starts with `<Import Project="$([MSBuild]::GetPathOfFileAbove('Directory.Build.props', '$(MSBuildThisFileDirectory)../'))" />` — a `Directory.Build.props` does not inherit the one above on its own.
- **A `.csproj` declares only what is its own**: references, and for a package its `Description` / `PackageTags`. The project inherits everything else: a property that a project repeats is a property that will drift.
- Comment each `PropertyGroup` with what it is for. Indent `.props` and `.csproj` with tabs.

## Versions

- **One `VersionPrefix`, in the root props**, versions what the repo delivers — the service's image, or every package of a library at once (lockstep). No project sets `<Version>`: it would override the prefix.
- **A piece released on its own cycle** — the contracts, a read model (`<Service>.Query`) — lives in a repository of its own, with its own root `VersionPrefix`. A service repo never carries a second version inside it.
- SemVer: a feature is a minor, anything a consumer cannot see (tests, docs, a dependency bump) a patch, a breaking change a major. Never publish a version to the feed twice.

## Central Package Management

- `Directory.Packages.props` with `ManagePackageVersionsCentrally=true`: every version — third-party, the house libraries, the contracts — is a `<PackageVersion>` there, **alphabetical**. A `.csproj` references packages **without** a version.
- Projects inside the repo reference each other with `ProjectReference`, never through CPM.
- Keep the house libraries' versions in step across repos; the audit catches a stale transitive dependency, not a reviewer.

## Updating packages — a minimum release age

- **A third-party version lands only once it is three days old.** Within that window, someone usually detects a trojanized release from a hijacked account, and the registry pulls it. `pnpm` applies the same rule with `minimumReleaseAge`, but NuGet has no setting for it. So check the age when you bump: the version's date is on its nuget.org page, or `published` in `https://api.nuget.org/v3/registration5-semver1/<id>/<version>.json` (the id lowercase).
- **Exempt: the packages you or your organization publish** — your own libraries and your contracts land the day they ship.
- **Exempt: the fix for a known vulnerability** — one the audit already raises, or one the publisher's release notes announce as a security fix. The release notes can announce the fix before the advisory database lists it (Microsoft's monthly .NET patches name their CVEs). A known vulnerability outweighs the hypothetical risk of a fresh version: take the fix the day it ships, and note why it skipped the wait.
- **The wait is the default, not a lock.** If any other case cannot wait, someone decides to skip the wait and writes the reason in the commit. Never bump silently.
- A dependency releasing patches in quick succession is the case the wait exists for: the next day's patch often fixes today's.
- `dotnet list <solution> package --outdated` lists what can move; every candidate still goes through the age check.

## The audit gate

```xml
<NuGetAudit>true</NuGetAudit>
<NuGetAuditMode>all</NuGetAuditMode>
<NuGetAuditLevel>low</NuGetAuditLevel>
<WarningsAsErrors>$(WarningsAsErrors);NU1903;NU1904</WarningsAsErrors>
```

Every restore audits direct **and** transitive packages and reports every severity (`low`). `all` is already the default from `net10.0`; the props state it so that it holds on older targets. With `TreatWarningsAsErrors` on, **every reported advisory fails the build**, `NU1901` to `NU1904` alike. If the blanket setting ever goes, the explicit `NU1903;NU1904` keeps those two as errors. The fix is a version bump, or an override of the transitive package in CPM. If you analyze an advisory and it does not apply, exclude it with a `NuGetAuditSuppress` item that names its advisory URL. This is the last resort, and the only sanctioned one: never `NoWarn`.

## global.json

At the root, it selects the test runner: `{ "test": { "runner": "Microsoft.Testing.Platform" } }`. Under `dotnet test`, xUnit v3 defaults to VSTest, which would need `Microsoft.NET.Test.Sdk`. The test projects carry the MTP runner instead, so without this file `dotnet test` finds nothing (see `testing-dotnet`). Pin an SDK there only with a reason.

## Feeds

- **Every repo carries a `nuget.config` at its root**, and it always starts from the same base: `<clear />`, then `nuget.org` mapped to everything:

  ```xml
  <configuration>
    <packageSources>
      <clear />
      <add key="nuget.org" value="https://api.nuget.org/v3/index.json" protocolVersion="3" />
    </packageSources>
    <packageSourceMapping>
      <packageSource key="nuget.org">
        <package pattern="*" />
      </packageSource>
    </packageSourceMapping>
  </configuration>
  ```

  `<clear />` drops every source inherited from the user-level and machine configs, so the repo restores the same everywhere. Without it, a second inherited source would raise `NU1507` under Central Package Management, and the gates make that an error. A repo that consumes a private feed **extends** the base with one more `<add>` and its own `packageSource`. That `packageSource` maps its package prefix (`<Org>.*`), so a package can only come from the feed it belongs to.
- **It holds no credentials.** A developer's credentials live in the user-level NuGet config. CI's come from a read-only token in an organization secret, passed as `NuGetPackageSourceCredentials_<FeedName>`.
- Tooling never reads or rewrites `nuget.config`, `appsettings*.json` or user secrets: hand changes to them to the user.
- If a restore can't find a package right after its publish, the cause is usually the HTTP cache. Restore with `--no-http-cache` before you suspect the feed.
