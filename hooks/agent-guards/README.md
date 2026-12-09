# agent-guards

Hooks that Claude Code runs before every `Bash`, `PowerShell`, `Monitor`, `Read` and `Grep` call. The guard reads the command of `Monitor` as a bash command. They hold the rules the other skills state, so an agent cannot break them by mistake. They guard the agent only: the real guarantees for people and every other tool are the branch protections and the checks in CI.

## What it blocks

### Git

- A commit, merge, cherry-pick, revert or `git am` on `main`, `master`, `develop` or a `release/<major>.x` branch (`release/3.x`, the branch that patches an old major), in the repo where the command runs. `git merge --ff-only` and `--abort`, `--continue`, `--quit` or `--skip` stay allowed.
- A `git pull` of another branch into one of those branches (`git pull origin other-branch`). `git pull`, `git pull --ff-only` and `git pull origin develop` on `develop` stay allowed.
- A push to one of those branches, also written as git reads it (`refs/heads/main`, `heads/main`, `HEAD:heads/main`), a push of `HEAD` or `@` from one of them, a wildcard refspec that matches one (`'refs/heads/*:refs/heads/*'`), and the refspec `:`, which pushes every branch that the remote also has.
- A force push in any form (`--force`, `--force-with-lease`, `-f`, `+ref`, `--mirror`), and `git push --all` or `--branches`.
- `--no-verify` and its prefixes (`--no-veri`), `git commit -n`, `git -c core.hooksPath=…` or the same through `GIT_CONFIG_KEY_<n>` or `GIT_CONFIG_PARAMETERS`, and `git config` that sets or unsets `core.hooksPath`.
- `git commit --amend`, and a commit message read from a secret file (`git commit -F .env`).
- Deleting, moving or renaming a protected branch: `git push --delete`, `git push origin :main`, `git branch -d`, `-D`, `-f`, `-m` or `-M` on one, `git branch -c` or `-C` onto one, `git switch -C` or `git checkout -B` on one, and `git update-ref`.
- Deleting or moving a release tag: `git push --delete`, `git push origin :v1.2.3`, `git push origin :tags/v1.2.3`, `git push --prune` with a tag refspec, `git tag -d`, `git tag -f`, and `git update-ref` on a tag. A release tag is anything under `refs/tags/` or `tags/`, or a whole version: `v2`, `v1.2`, `v1.2.3`, `v1.2.3-rc.1+build.7`, and `1.2.3` with an optional pre-release and build. A pre-release or a build follows three numbers only, so a work branch such as `v3-pin-workflows-202612031541` is no tag.
- `git credential fill`, and `get` of a credential helper (`git credential-manager get`, `git-credential-manager get`).

The guard reads git options as git does: any unique prefix of a long option (`--amen`, `--mirr`), a group of short flags (`git tag -fam msg v1.0.0`), and the value that an option takes, which is not a ref or a flag (`git push -o ci.skip origin`, `git commit -m "-n"`).

A command that only shows its help gets no verdict: `git commit --help`, `git --help commit`, `git branch -h` (a lone `-h`), and a `--help` flag later in the commands that git's option parser reads (`git push origin main --help`). The same applies to `gh` with `--help` or `-h` (`gh pr merge --help`). In `gh auth`, `gh config`, `gh repo create` and `gh repo edit`, `-h` is an option, so only `--help` counts. A `--help` counts only as the first argument or after a word that is not an option. After an option, it can be the value of that option, and the command runs (`git commit -m --help`, `gh pr comment 1 -b --help`). In `git log`, `git show`, `git diff` and the other commands that read files, only a `--help` right after the command counts.

### GitHub CLI

- `gh repo delete`, `gh api -X DELETE` on a repository, a protected branch or a tag, `gh api -X PATCH` on a protected branch or a tag (it moves the ref), and `gh release delete --cleanup-tag`. The endpoint of `gh api` can also be a whole URL (`https://api.github.com/repos/…`, `/api/v3/repos/…` on GitHub Enterprise) or end in `/`.
- The guard finds the command and the action of `gh` after the flags that take a value: `gh -R o/r pr merge 1` and `gh pr --repo o/r merge 1` are `gh pr merge`.
- `gh pr merge --delete-branch` (`-d`, also in a group such as `-sd`): it deletes the head branch, which is `develop` in a repository that still has one. In `git-workflow` the repository deletes a merged head branch on its own.
- Printing the GitHub token: `gh auth token`, `--show-token` and `-t` (also `--show-token=true`, `-t=true` and in a group such as `-at`), and `gh config get oauth_token`.

### Packages

- One-off downloads: `npx`, `pnpx`, `bunx`, `bun x`, `pnpm dlx`, `yarn dlx`, `npm exec`, `uvx`, `uv tool run`, `pipx run`, `dnx` and `dotnet tool exec`, also after options such as `pnpm --filter x dlx`, and through the pnpm aliases `pn dlx` and `pnx`. Also the starters that `npm`, `pnpm`, `yarn` or `bun create x` and `npm init x` download. `npm init` without a starter stays allowed.
- In a repository that pins pnpm (`pnpm-lock.yaml`, or `packageManager` set to pnpm in `package.json`), the installs of `npm` and `yarn` (`npm install`, `npm ci`, `npm update`, `yarn`, `yarn add`…): they would skip the lockfile, the `allowBuilds` review and the release-age wait. The guard looks for those files in the folder of the command and in each folder above it, up to the git top level, so `cd packages/x && npm install` in a pnpm workspace is blocked too. In a repository without pnpm they stay allowed.
- The pnpm options that skip the release-age wait for one run: `--minimum-release-age` and `--minimum-release-age-exclude`, also as `--config.minimum-release-age=…` and in camelCase, and `pnpm audit --fix` without `--no-add-release-age-exclusions`, which since pnpm 12.23 adds each fixed version to `minimumReleaseAgeExclude`.
- The same settings as environment variables of a `pnpm` run, set before it, with `env`, `export` or `$env:` in the same command: `npm_config_minimum_release_age`, `npm_config_minimum_release_age_exclude` and their `pnpm_config_` forms, in any case.
- `pnpm config set`, `pnpm set` or `pnpm config delete` of `minimum-release-age`, `minimum-release-age-exclude` or their camelCase names (`minimumReleaseAge`): the wait and its exceptions are the person's decision, written in `pnpm-workspace.yaml`.
- Publishing by hand: `npm`, `pnpm`, `yarn` or `bun publish`, also after options such as `pnpm -r publish`, `pnpm --filter x publish`, `npm --tag beta publish` or `npm -C x publish`, and as `yarn npm publish`, `changeset publish` or `lerna publish` (also as `pnpm changeset publish`), and `dotnet nuget push` or `nuget push`. A `--dry-run` publishes nothing, so it stays allowed.

### Downloads that run

- A download piped into a shell or an interpreter, through any pipe: `curl … | tee x | sudo bash`, `| sh`, `| python3`, `| node`, `| iex`, `| % { iex $_ }`, and into a process substitution that reads it (`| tee >(bash)`, `> >(bash)`).
- A download in the program argument: `bash <(curl …)`, `source <(curl …)`, `bash -c "$(curl …)"`, `eval "$(wget …)"`, `iex (iwr …)` and `DownloadString`.
- `pwsh -EncodedCommand` in any form (`-enc`, `-e`, `-ec`): it hides the code it runs.
- An interpreter that reads the download as data stays allowed: `python3 -m json.tool`, `node -e …`, a script file.

### Secrets

- A command that reads a secret file, or a glob that aims at one (`cat .e*`, `cat **/.env*`, `cat ~/.s*h/*`). A glob aims at secrets when it matches a secret path and no ordinary one. The guard matches the glob against the whole path. It finds the file in an argument, an item of a PowerShell list (`Get-Content README.md, .env`), a `<` redirect (also `$(< .env)`), curl's `@file`, a `-Path:file` or `--name=file` value, and `HEAD:file`.
- `git diff`, `git show`, `git log`, `git blame`, `git cat-file` and `git stash show` on a secret file, and `git add` of a secret file.
- `find … -exec` with a command that reads, such as `cat` or `grep`, on a secret file, a glob that aims at one or a secret folder. PowerShell's `[IO.File]::ReadAllText` and the other `[IO.File]` calls that read or copy a file.
- A command that lists a secret file or a glob that aims at one (`find`, `ls`, `Get-ChildItem`, `echo`…), piped to a command that reads the names it gets: through `xargs` (`find . -name '.env*' | xargs cat`), or in PowerShell to `Get-Content`, `Select-String` or `Copy-Item` (`Get-ChildItem -Filter .env | Get-Content`). A pipe to a command that does not read, such as `wc -l` or `xargs rm`, stays allowed.
- The code that `python -c`, `node -e`, `--eval=` or `-p`, `ruby -e`, `perl -e` and `php -r` run, also in a group of flags (`node -pe`, `perl -le`, `python3 -uc`) or joined to its flag (`python3 -c"…"`), when a string in it names a secret file (`open('.env')`) or it prints the whole environment (`process.env`, `os.environ`, `ENV`, `%ENV`). One variable by name (`process.env.HOME`, `os.environ.get('HOME')`) stays allowed.
- `dotnet user-secrets list`, which prints the secrets of a project.
- The `Read` tool on a secret file, and the `Grep` tool on a secret file, folder or glob.
- Printing the whole environment: `env` or `printenv` without a name, `export` or `export -p`, `set` without arguments, `declare -p` or `-x`, `Get-ChildItem env:`, the `env:` drive with a wildcard (`Get-ChildItem env:*TOKEN*`) and `[Environment]::GetEnvironmentVariables()`.
- Printing a variable whose name holds `TOKEN`, `SECRET`, `PASSWORD`, `API_KEY`, `PRIVATE_KEY` or `CREDENTIAL`: `echo $GH_TOKEN`, `printenv GH_TOKEN`, `$env:GH_TOKEN`, `Get-Item env:GH_TOKEN`. A command that only uses it, such as `curl -H "Authorization: Bearer $GH_TOKEN"`, stays allowed. So does a PowerShell assignment that keeps it in a variable (`$t = $env:GH_TOKEN`), and a `$` that the shell does not expand: in single quotes or after an escape (`echo 'Set $GITHUB_TOKEN'`, `"\$GH_TOKEN"`, ``"`$env:GH_TOKEN"``).

These commands name a secret file but do not print it, so they stay allowed:

- `ls`, `test`, `[`, `touch`, `echo`, `chmod`, `rm` and `ssh`.
- `Test-Path`, `Get-Item`, `New-Item` and `Set-Content`.
- `git status`, `git check-ignore` and `git rm`.
- An `--env-file` or `--kubeconfig` option.

The guard does not read these arguments as files:

- The search pattern of `grep`, `rg`, `git grep` (`git grep -n .env`) and `Select-String`, also after `-Path file`.
- A glob of `rg` that leaves files out (`rg TODO -g '!*.pem'`).
- The text of `git log --grep`, `-S` and `-G`.
- The value of a text option: `--title`, `--body`, `--message`, `--notes`, and `-t` or `-b` of `gh`.
- An `--exclude` or `--test-name-pattern` value.
- A git pathspec that excludes files (`':!*.pem'`).
- The destination of a copy (`cp .env.example .env`).

A folder such as `.ssh/` counts only in a word that can be a path. It does not count in free text with spaces.

The secret files are:

- `.env` and `.env.*`, `.envrc` and `.dev.vars`.
- Keys and certificates: `*.pem`, `*.key`, `*.pfx`, `*.p12`, `*.crt`, `*.cer`, `*.ppk`, `*.jks` and `*.keystore`.
- `id_rsa` and the other SSH private keys, and all files under `.ssh/`, `.aws/` and `.config/gcloud/`.
- All files under `~/.azure/`, and the Azure CLI token files in any `.azure/` folder.
- `.netrc`, `.git-credentials`, `.npmrc`, `.pypirc`, `.pgpass` and `.htpasswd`.
- .NET files: `appsettings.json`, `appsettings.*.json`, `secrets.json`, `launchSettings.json`, `nuget.config` and `*.user`.
- `*.bak`, `*.dump` and `*.tfstate`.
- `credentials.json`, Claude Code's `.credentials.json` and service account JSON files.
- The GitHub CLI's `hosts.yml`, `.docker/config.json` and `.kube/config`.

These names are not secrets:

- A name that ends in `.example`, `.sample`, `.template`, `.dist` or `.pub`.
- A `.env.*` name that ends in a source code extension, such as `.env.schema.ts`, `.js`, `.mjs`, `.cjs`, `.py` or `.cs`.

`git add` still stages the `appsettings*.json`, `launchSettings.json` and `nuget.config` files that a .NET repo commits. It does not stage the user-level `NuGet.Config`.

## What asks first

- Sending data out of the machine: `curl` or `wget` uploads (`-d`, `-F`, `-T`, `--data*`, `--form`, `--json`, `--post-*`, also joined as `-sd x` or `-dx`), and `-X`, `--request` or `--method` with POST, PUT or PATCH.
- `Invoke-WebRequest` or `Invoke-RestMethod` with `-Body`, `-InFile`, `-Form` or a POST, PUT or PATCH method, also as a prefix (`-Meth`) or as `-Name:value`.
- `scp` or `rsync` to a remote host, `nc`, `ncat` or `socat`, and `gh gist create`.
- `gh api` writes: POST, PUT, PATCH or DELETE, or fields without a method. A GraphQL mutation asks too, also from a file (`-F query=@q.graphql`), and so does a file the guard cannot read. A GraphQL query without a mutation does not ask. A POST to `repos/…/issues/<n>/sub_issues` does not ask: it links a sub-issue, as `create-backlog` does after the person approved the backlog.
- Discarding work: `git reset --hard`, `git clean -f`, `git checkout -- …`, `git checkout <ref> <paths>`, `git checkout .`, `git checkout src/a.ts` (a name with an extension, `./x` or `x/`), `git checkout -f`, `git switch -f` or `--discard-changes`, `git restore` unless it only unstages (`--staged` or `-S` without `--worktree` or `-W`), `git stash drop` and `git stash clear`.
- Recursive deletes, with or without force: `rm -r` or `rm -rf`, `Remove-Item -Recurse` in any prefix (`ri x -r`), `rmdir /s`, `del /s`, `find -delete` and `find -exec rm -r`.
- Pushing a tag, because a `v*` tag is a release that publishes or deploys: `git push origin v4.0.0`, `v2`, `v2026.12.03`, `1.4.0`, `git push origin tag <name>`, `refs/tags/…`, `tags/…`, `--tags` and `--follow-tags`.
- `git config --global` or `--system` when it writes, `gh auth switch`, `gh pr merge` and `gh release delete`. A `git config --global` that only reads stays allowed: `--get`, `--list` or `-l`, `git config get` or `list`, or a key without a value.
- `gh` commands that change what other people see:
  - `gh issue close`, `edit`, `comment`, `delete`, `transfer` or `lock`.
  - `gh pr close`, `review`, `comment` or `edit`.
  - `gh release create`, `edit` or `upload`.
  - `gh repo edit`, `create`, `rename` or `archive`.
  - `gh secret set` or `delete`, and `gh variable set` or `delete`.
  - `gh workflow run`, `enable` or `disable`.
  - `gh label create`, `edit` or `delete`.
- `gh issue create` in another repository (`-R` or `--repo`). `gh issue create` and `gh pr create` in this repository stay allowed.

A blocked call returns its reason to the agent, which then changes course. A call that asks shows the reason to the person, who approves or rejects it.

In the permission modes that never ask the person (`auto`, `bypassPermissions`, `dontAsk`), the guard blocks a call that would ask. Otherwise it would run and nobody would see it. The agent then asks in the conversation, and the person runs the command themselves or leaves that mode.

## The settings that go with it

The guard is one layer. The permission rules of a repository's `.claude/settings.json` are another, and they apply to everyone who works in that repository. [agent-settings](https://github.com/JorgeCostaMacia/agent-settings) holds the reference rules, and says how to copy them and what each block does. This repository's own `.claude/settings.json` is a copy of it.

A settings `ask` rule shows its prompt even in `auto` and `bypassPermissions` mode. A settings rule matches the command as it is written, but not inside `bash -c "…"`. The guard reads those forms too, and it covers what a pattern cannot express, such as the writes of `gh api` and uploads with `curl`. Use both.

## How it reads a command

The guard splits a command as the shell does: quotes, escapes, `;`, `&&`, `||`, pipes, redirects and comments. It reads bash's `$'…'` with its escapes (`$'ma\x69n'` is `main`) and `$"…"` as quotes. It reads braces in a ref as the shell expands them: `git push origin {main,feat}` pushes `main` and `feat`. In PowerShell the backslash is a path separator and the backtick is the escape.

It checks the commands inside `$( … )`, backticks, `<( … )`, subshells, `{ }` groups, PowerShell casts (`[void](…)`) and the values of a PowerShell hashtable (`@{ a = (…) }`), the command after `$x=` in PowerShell, the command after `env`, `sudo`, `command`, `time`, `nohup`, `stdbuf`, `ionice`, `xargs`, `winpty`, `setsid`, `chronic`, `caffeinate`, `flock` and `wsl`, and the body of a function defined on one line (`f() { …; }`, `function f { …; }`). It checks the code that `bash -c`, `pwsh -Command`, `cmd /c` (also `cmd //c`, as Git Bash needs it), `eval`, `watch`, `trap`, `su -c`, `script -c`, `flock -c` and `Invoke-Expression` run, and the command that `Start-Process git -ArgumentList "push"` runs. It skips the values of the `pwsh` and `powershell` launch parameters, in any prefix (`-WindowStyle Hidden`, `-Exec Bypass`). A heredoc or a here-string is data, unless a shell or an interpreter reads it as its program (`bash <<EOF`, `pwsh -Command - <<EOF`, `python3 - <<EOF`, `node <<EOF`). The guard checks a shell program as commands, and an interpreter program as the code of `python -c`.

It follows `cd`, `pushd`, `popd` and `Set-Location`, `git -C`, `--git-dir`, `--work-tree` and `GIT_DIR` earlier in the command, and a branch switch too. For `git switch -` or `git checkout -` it asks git for the branch checked out before. It asks git for the branch of that repo only when a rule needs it, once per folder, and waits at most 3 seconds for the answer. A folder it cannot know, such as `git -C "$(…)"` or `cd "$REPO"`, counts as the folder the command is in, so the session's folder if nothing moved before. When that blocks a call, the reason names the folder that the guard could not know, so the agent writes the path out. It writes out `$HOME` and `$PWD`.

## Limits

The guard reads commands, so it catches the usual ways to do something, not every way. For a script written to a file and run later, it checks only the name. It does not know the value of a variable or of a substitution. It sees an environment variable only when the same command sets it, and it does not read the files that a tool writes, such as a change of the release-age wait in `pnpm-workspace.yaml`: review shows those. In the code of `node -e`, `python -c` and the like, a string that reads as a glob aiming at a secret is blocked, also when the code uses it as a regex (`"[\s\S]*?"`): a glob function would read the secret, and the guard cannot tell the two uses apart. Write that regex another way, for example `/[^]*?/`. It blocks a command that nests more than 50 levels of `( )`, `$( )`, backticks or shells. No ordinary command does, and reading it would need too much stack. It is one layer. The sandbox of Claude Code, which limits files and network for every process, the branch protections and the permission prompts are the others.

## Requirements

Node.js on the `PATH`. The script has no dependencies.

## How it works

`hooks/hooks.json` registers one `PreToolUse` hook that runs `hooks/guard.mjs`; the folder `hooks/agent-guards/` is the plugin root. The script reads the call on stdin, decides, and writes the decision. Claude Code stops the hook after 10 seconds. If the script itself fails, it blocks the call and says why: a call that the guard could not check does not run. To get past a bug in the guard, run the command yourself or turn the plugin off until it is fixed. A timeout or a missing `node` lets the call through, because Claude Code decides those cases, not the script.

## Tests

```bash
node --test "hooks/*/hooks/*.test.mjs"
```

A new rule comes with the cases that prove it blocks what it should and lets through what it should not touch. The `Test` workflow runs them on each pull request to `main` or to a `release/<major>.x` branch, and on each push to them.
