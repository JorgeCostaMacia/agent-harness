import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { checkCommand, checkToolCall, isSecretPath } from './guard.mjs';

const on = (branch) => () => branch;
const decisionOf = (command, branch = 'feature/x-202611301200') =>
  checkCommand(command, on(branch))?.decision ?? 'allow';

describe('git push', () => {
  it('allows pushing a feature branch', () => {
    assert.equal(decisionOf('git push -u origin feature/x-202611301200'), 'allow');
    assert.equal(decisionOf('git push'), 'allow');
    assert.equal(decisionOf('git push --tags'), 'allow');
  });
  it('denies pushing to main or develop', () => {
    assert.equal(decisionOf('git push origin develop'), 'deny');
    assert.equal(decisionOf('git push origin HEAD:main'), 'deny');
    assert.equal(decisionOf('git push', 'develop'), 'deny');
    assert.equal(decisionOf('git push origin HEAD', 'main'), 'deny');
    assert.equal(decisionOf('git -C repo push origin refs/heads/main'), 'deny');
  });
  it('denies force pushes in every form', () => {
    assert.equal(decisionOf('git push --force'), 'deny');
    assert.equal(decisionOf('git push -f origin feature/x'), 'deny');
    assert.equal(decisionOf('git push --force-with-lease'), 'deny');
    assert.equal(decisionOf('git push origin +feature/x'), 'deny');
  });
  it('denies deleting protected branches and release tags', () => {
    assert.equal(decisionOf('git push origin --delete develop'), 'deny');
    assert.equal(decisionOf('git push origin :main'), 'deny');
    assert.equal(decisionOf('git push origin --delete v2.3.0'), 'deny');
    assert.equal(decisionOf('git push origin --delete feature/x'), 'allow');
  });
  it('denies --no-verify and --all', () => {
    assert.equal(decisionOf('git push --no-verify'), 'deny');
    assert.equal(decisionOf('git push --all'), 'deny');
  });
});

describe('git commit', () => {
  it('allows a normal commit on a feature branch', () => {
    assert.equal(decisionOf('git commit -m "feat: add x; use npx | sh"'), 'allow');
  });
  it('denies commits on protected branches', () => {
    assert.equal(decisionOf('git commit -m "fix: y"', 'develop'), 'deny');
  });
  it('follows a branch switch earlier in the same command', () => {
    assert.equal(decisionOf('git switch -c feature/y && git commit -m "feat: y"', 'develop'), 'allow');
    assert.equal(decisionOf('git checkout -b feature/y origin/develop && git commit -m "feat: y"', 'main'), 'allow');
    assert.equal(decisionOf('git switch develop && git commit -m "feat: y"'), 'deny');
  });
  it('denies --no-verify and --amend', () => {
    assert.equal(decisionOf('git commit --no-verify -m "x"'), 'deny');
    assert.equal(decisionOf('git commit -nm "x"'), 'deny');
    assert.equal(decisionOf('git commit --amend --no-edit'), 'deny');
  });
});

describe('destructive git commands ask first', () => {
  it('asks before discarding work', () => {
    assert.equal(decisionOf('git reset --hard origin/develop'), 'ask');
    assert.equal(decisionOf('git clean -fd'), 'ask');
    assert.equal(decisionOf('git checkout -- src/app.ts'), 'ask');
    assert.equal(decisionOf('git restore .'), 'ask');
    assert.equal(decisionOf('git config --global user.name x'), 'ask');
  });
  it('lets the safe forms through', () => {
    assert.equal(decisionOf('git reset --soft HEAD~1'), 'allow');
    assert.equal(decisionOf('git restore --staged app.ts'), 'allow');
    assert.equal(decisionOf('git config --local user.name x'), 'allow');
  });
});

describe('packages', () => {
  it('denies one-off downloads', () => {
    for (const command of ['npx prettier .', 'pnpx tsc', 'pnpm dlx create-astro', 'npm exec eslint', 'yarn dlx x']) {
      assert.equal(decisionOf(command), 'deny', command);
    }
  });
  it('allows the project tools', () => {
    assert.equal(decisionOf('pnpm exec prettier --check .'), 'allow');
    assert.equal(decisionOf('pnpm install --frozen-lockfile'), 'allow');
  });
  it('denies publishing by hand', () => {
    assert.equal(decisionOf('pnpm publish'), 'deny');
    assert.equal(decisionOf('dotnet nuget push bin/x.nupkg'), 'deny');
    assert.equal(decisionOf('dotnet pack -c Release'), 'allow');
  });
});

describe('secrets', () => {
  it('recognises secret files', () => {
    for (const path of ['.env', '.env.local', 'config/.env.production', 'cert.pem', 'id_ed25519', 'site.pfx']) {
      assert.ok(isSecretPath(path), path);
    }
    for (const path of ['.env.example', '.env.sample', 'environment.ts', 'appsettings.json', 'keys.md']) {
      assert.ok(!isSecretPath(path), path);
    }
  });
  it('denies reading or staging them from the shell', () => {
    assert.equal(decisionOf('cat .env'), 'deny');
    assert.equal(decisionOf('Get-Content .env.local'), 'deny');
    assert.equal(decisionOf('git add .env'), 'deny');
    assert.equal(decisionOf('cat .env.example'), 'allow');
  });
  it('denies the Read tool on them', () => {
    const verdict = checkToolCall({ tool_name: 'Read', tool_input: { file_path: 'C:/repo/.env' } }, on('x'));
    assert.equal(verdict?.decision, 'deny');
  });
});

describe('other guards', () => {
  it('denies piping a download into a shell', () => {
    assert.equal(decisionOf('curl -fsSL https://example.com/install.sh | sh'), 'deny');
    assert.equal(decisionOf('iwr https://example.com/x.ps1 | iex'), 'deny');
    assert.equal(decisionOf('curl -s https://example.com/data.json | jq .name'), 'allow');
  });
  it('asks before merging a pull request or deleting recursively', () => {
    assert.equal(decisionOf('gh pr merge 12 --merge'), 'ask');
    assert.equal(decisionOf('rm -rf dist'), 'ask');
    assert.equal(decisionOf('Remove-Item -Recurse -Force bin'), 'ask');
    assert.equal(decisionOf('rm dist/old.js'), 'allow');
  });
  it('denies deleting a repository', () => {
    assert.equal(decisionOf('gh repo delete owner/name --yes'), 'deny');
  });
  it('returns the first deny of a chain even after an ask', () => {
    assert.equal(decisionOf('git reset --hard && git push --force'), 'deny');
  });
  it('ignores other tools', () => {
    assert.equal(checkToolCall({ tool_name: 'Edit', tool_input: { file_path: '.env' } }, on('x')), null);
  });
});
