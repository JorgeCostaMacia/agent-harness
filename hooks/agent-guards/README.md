# agent-guards

Hooks that Claude Code runs before every `Bash`, `PowerShell` and `Read` call. They hold the rules the other skills state, so an agent cannot break them by mistake. They guard the agent only: the real guarantees for people and every other tool are the branch protections and the checks in CI.

## What it does

| Decision | Calls |
| --- | --- |
| Blocks | push, commit or deletion on `main`, `master` or `develop`; force push in any form; `--no-verify`; `git commit --amend`; deleting a release tag on the remote; `git push --all`; `npx`, `pnpx`, `bunx`, `pnpm dlx`, `yarn dlx` and `npm exec`; `npm`, `pnpm` or `yarn publish` and `dotnet nuget push`; reading or staging `.env*` (except `.env.example` and the like), `*.pem`, `*.key`, `*.pfx`, `*.p12`, anything under `.ssh/` or `.azure/`, `.netrc`, `.git-credentials`, `.npmrc`, `.pypirc`, `.aws/credentials`, the GitHub CLI's `hosts.yml`, `.docker/config.json`, `.kube/config` and the user-level `NuGet.Config`; printing the GitHub token (`gh auth token`, `--show-token`); a download piped into a shell; `gh repo delete` |
| Asks first | sending data out of the machine: `curl` or `wget` uploads (`-d`, `-F`, `-T`, `--data*`, `--form`, `--json`, `--post-*`), `Invoke-WebRequest` or `Invoke-RestMethod` with `-Body`, `-InFile` or a POST, PUT or PATCH method, `scp` or `rsync` to a remote host, and `nc`, `ncat` or `socat`; `git reset --hard`, `git clean -f`, `git checkout -- …` or `.`, `git restore` without `--staged`, `git config --global` or `--system`, `gh auth switch`, `gh pr merge`, `rm -rf` and `Remove-Item -Recurse -Force` |

The guard checks the commands nested inside `$( … )` and backticks like the rest. A blocked call returns its reason to the agent, which then changes course. A call that asks shows the reason to the person, who approves or rejects it.

In the permission modes that never ask the person (`auto`, `bypassPermissions`, `dontAsk`), the guard blocks a call that would ask. Otherwise it would run and nobody would see it. The agent then asks in the conversation, and the person runs the command themselves or leaves that mode.

## Limits

The guard reads commands, so it catches the usual ways to do something, not every way. For a script written to a file and run later, it checks only the name. It is one layer. The sandbox of Claude Code, which limits files and network for every process, the branch protections and the permission prompts are the others.

## Requirements

Node.js on the `PATH`. The script has no dependencies.

## How it works

`hooks/hooks.json` registers one `PreToolUse` hook that runs `hooks/guard.mjs`; the folder `hooks/agent-guards/` is the plugin root. The script reads the call on stdin and splits the command into its parts (quotes, `&&`, `;` and pipes included). It follows a branch switch earlier in the same command, and asks git for the current branch only when a push or a commit needs it. If the script itself fails, it lets the call through and says so.

## Tests

```bash
node --test hooks/agent-guards/hooks/
```

A new rule comes with the cases that prove it blocks what it should and lets through what it should not touch.
