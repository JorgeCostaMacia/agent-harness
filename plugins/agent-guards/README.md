# agent-guards

Hooks that Claude Code runs before every `Bash`, `PowerShell` and `Read` call. They hold the rules the other skills state, so an agent cannot break them by mistake. They guard the agent only: the real guarantees for people and every other tool are the branch protections and the checks in CI.

## What it does

| Decision | Calls |
| --- | --- |
| Blocks | push, commit or deletion on `main`, `master` or `develop`; force push in any form; `--no-verify`; `git commit --amend`; deleting a release tag on the remote; `git push --all`; `npx`, `pnpx`, `bunx`, `pnpm dlx`, `yarn dlx` and `npm exec`; `npm`, `pnpm` or `yarn publish` and `dotnet nuget push`; reading or staging `.env*` (except `.env.example` and the like), `*.pem`, `*.key`, `*.pfx`, `*.p12` and SSH keys; a download piped into a shell; `gh repo delete` |
| Asks first | `git reset --hard`, `git clean -f`, `git checkout -- …` or `.`, `git restore` without `--staged`, `git config --global` or `--system`, `gh pr merge`, `rm -rf` and `Remove-Item -Recurse -Force` |

A blocked call returns its reason to the agent, which then changes course. A call that asks shows the reason to the person, who approves or rejects it.

## Requirements

Node.js on the `PATH`. The script has no dependencies.

## How it works

`hooks/hooks.json` registers one `PreToolUse` hook that runs `hooks/guard.mjs`. The script reads the call on stdin, splits the command into its parts (quotes, `&&`, `;` and pipes included), follows a branch switch earlier in the same command, and asks git for the current branch only when a push or a commit needs it. If the script itself fails, it lets the call through and says so.

## Tests

```bash
node --test plugins/agent-guards/hooks/guard.test.mjs
```

A new rule comes with the cases that prove it blocks what it should and lets through what it should not touch.
