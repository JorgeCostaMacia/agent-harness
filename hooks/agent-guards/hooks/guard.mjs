#!/usr/bin/env node
// PreToolUse guard for Claude Code. Reads the hook input on stdin and either lets the call through (exit 0),
// blocks it (exit 2, the reason on stderr) or asks the person (a permissionDecision of "ask" on stdout).

import { execFileSync } from 'node:child_process';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PROTECTED_BRANCHES = new Set(['main', 'master', 'develop']);
const SHELLS = new Set(['sh', 'bash', 'zsh', 'pwsh', 'powershell', 'iex', 'invoke-expression']);
const DOWNLOADERS = new Set(['curl', 'wget', 'iwr', 'irm', 'invoke-webrequest', 'invoke-restmethod']);
const READERS = new Set(['cat', 'head', 'tail', 'less', 'more', 'bat', 'type', 'gc', 'get-content', 'source', '.']);

const deny = (reason) => ({ decision: 'deny', reason });
const ask = (reason) => ({ decision: 'ask', reason });

const CREDENTIAL_FILES = new Set(['.netrc', '_netrc', '.git-credentials', '.npmrc', '.pypirc']);
const CREDENTIAL_PATHS = [
  '.aws/credentials',
  '.config/gh/hosts.yml',
  'github cli/hosts.yml',
  '.docker/config.json',
  '.kube/config',
  'nuget/nuget.config',
  '.azure/',
  '.ssh/',
];
// curl's short flags are case-sensitive: -F and -T upload, while -f (fail) and -t (telnet option) do not.
const UPLOAD_SHORT_FLAGS = new Set(['-d', '-F', '-T']);
const UPLOAD_LONG_FLAGS = new Set([
  '--data',
  '--data-raw',
  '--data-binary',
  '--data-urlencode',
  '--form',
  '--form-string',
  '--upload-file',
  '--json',
  '--post-data',
  '--post-file',
  '--body-data',
  '--body-file',
]);

export function isSecretPath(path) {
  const clean = String(path).replace(/["']/g, '').replace(/\\/g, '/').toLowerCase();
  const name = basename(clean);
  if (/^\.env(\..+)?$/.test(name)) {
    return !/\.(example|sample|template|dist)$/.test(name);
  }
  if (CREDENTIAL_FILES.has(name) || CREDENTIAL_PATHS.some((part) => clean.includes(part))) return true;
  return /\.(pem|key|pfx|p12)$/.test(name) || /^id_(rsa|dsa|ecdsa|ed25519)$/.test(name);
}

// A command that sends data out of the machine: an upload with curl, wget or PowerShell, a copy to a remote host,
// or a raw socket.
function sendsDataOut(command, args) {
  const lower = args.map((a) => a.toLowerCase());
  if (['curl', 'wget'].includes(command)) {
    return args.some(
      (a) =>
        UPLOAD_SHORT_FLAGS.has(a) ||
        UPLOAD_LONG_FLAGS.has(a.toLowerCase().split('=')[0]) ||
        /^--method=(post|put|patch)$/i.test(a),
    );
  }
  if (['iwr', 'irm', 'invoke-webrequest', 'invoke-restmethod'].includes(command)) {
    const method = lower[lower.indexOf('-method') + 1];
    return lower.includes('-body') || lower.includes('-infile') || ['post', 'put', 'patch'].includes(method);
  }
  if (['scp', 'rsync'].includes(command)) return args.some((a) => /^[^/\\]*@?[^/\\:]+:/.test(a) && !/^[a-z]:/i.test(a));
  return ['nc', 'ncat', 'netcat', 'socat'].includes(command);
}

// Splits a shell command into segments of tokens, honouring quotes. Each segment records whether it is fed by a pipe.
export function parseSegments(command) {
  const segments = [];
  let tokens = [];
  let token = '';
  let hasToken = false;
  let quote = null;
  let piped = false;
  const pushToken = () => {
    if (hasToken) tokens.push(token);
    token = '';
    hasToken = false;
  };
  const pushSegment = (nextPiped) => {
    pushToken();
    if (tokens.length > 0) segments.push({ tokens, piped });
    tokens = [];
    piped = nextPiped;
  };
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote) {
      if (c === quote) quote = null;
      else token += c;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      hasToken = true;
    } else if (c === '\\' && i + 1 < command.length) {
      token += command[++i];
      hasToken = true;
    } else if (c === ' ' || c === '\t') {
      pushToken();
    } else if (c === '\n' || c === ';') {
      pushSegment(false);
    } else if (c === '&' || c === '|') {
      const doubled = command[i + 1] === c;
      if (doubled) i++;
      pushSegment(c === '|' && !doubled);
    } else {
      token += c;
      hasToken = true;
    }
  }
  pushSegment(false);
  return segments;
}

function stripPrelude(tokens) {
  let i = 0;
  while (i < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i])) i++;
  return tokens.slice(i);
}

// Returns { args, dir } for a git call: the arguments after the global options, and the -C directory if any.
function gitArgs(tokens) {
  let i = 1;
  let dir = null;
  while (i < tokens.length && tokens[i].startsWith('-')) {
    if (tokens[i] === '-C') dir = tokens[++i];
    else if (tokens[i] === '-c') i++;
    i++;
  }
  return { args: tokens.slice(i), dir };
}

const shortFlagHas = (token, letter) => /^-[A-Za-z]+$/.test(token) && token.includes(letter);
const branchOf = (ref) => ref.replace(/^refs\/heads\//, '');

function checkPush(args, branch) {
  const flags = args.filter((a) => a.startsWith('-'));
  const positionals = args.filter((a) => !a.startsWith('-'));
  const isForce =
    flags.some((f) => f === '--force' || f.startsWith('--force-') || f === '--mirror' || shortFlagHas(f, 'f')) ||
    positionals.slice(1).some((p) => p.startsWith('+'));
  if (isForce) return deny('Force pushes rewrite shared history and are not allowed. Push a new commit instead.');
  if (flags.includes('--no-verify')) {
    return deny('Pushing with --no-verify skips the hooks. Fix what the hook reports.');
  }
  const isDelete = flags.includes('--delete') || flags.some((f) => shortFlagHas(f, 'd'));
  const refspecs = positionals.slice(1);
  if (refspecs.length === 0) {
    if (flags.includes('--all')) return deny('git push --all would push main and develop. Push only your branch.');
    if (flags.includes('--tags')) return null;
    if (branch && PROTECTED_BRANCHES.has(branch)) {
      return deny(`The current branch is ${branch}. Changes reach it only through a pull request.`);
    }
    return null;
  }
  for (const spec of refspecs) {
    const deleting = isDelete || spec.startsWith(':');
    const destination = spec.includes(':') ? spec.slice(spec.indexOf(':') + 1) : spec;
    const target = branchOf(destination === 'HEAD' ? (branch ?? '') : destination);
    if (deleting && (/^refs\/tags\//.test(target) || /^v?\d+\.\d+\.\d+/.test(target))) {
      return deny(`Deleting the remote tag ${target} is not allowed: a released version is never reused.`);
    }
    if (PROTECTED_BRANCHES.has(target)) {
      return deny(`Pushing to or deleting ${target} is not allowed. It changes only through pull requests.`);
    }
  }
  return null;
}

function checkGit(tokens, state) {
  const { args, dir } = gitArgs(tokens);
  const [sub, ...rest] = args;
  const branch = state.branchFor(dir);
  switch (sub) {
    case 'push':
      return checkPush(rest, branch);
    case 'commit':
      if (rest.includes('--no-verify') || rest.some((a) => shortFlagHas(a, 'n'))) {
        return deny('Committing with --no-verify skips the hooks. Fix what the hook reports.');
      }
      if (rest.includes('--amend')) return deny('Amending is not allowed. Make a new commit instead.');
      if (branch && PROTECTED_BRANCHES.has(branch)) {
        return deny(`Commits on ${branch} are not allowed. Create a branch as the repo's workflow says.`);
      }
      return null;
    case 'add':
      if (rest.some(isSecretPath)) return deny('That file holds secrets and must never be staged.');
      return null;
    case 'switch':
    case 'checkout': {
      if (sub === 'checkout' && (rest.includes('--') || rest.includes('.'))) {
        return ask('This discards uncommitted changes in the working tree.');
      }
      const create = rest.findIndex((a) => ['-b', '-B', '-c', '-C', '--create'].includes(a));
      const target = create >= 0 ? rest[create + 1] : rest.find((a) => !a.startsWith('-'));
      if (target) state.switchTo(dir, target);
      return null;
    }
    case 'restore':
      if (!rest.includes('--staged') && !rest.includes('-S')) {
        return ask('This discards uncommitted changes in the working tree.');
      }
      return null;
    case 'reset':
      if (rest.includes('--hard')) return ask('git reset --hard discards uncommitted changes.');
      return null;
    case 'clean':
      if (rest.some((a) => a === '--force' || shortFlagHas(a, 'f'))) {
        return ask('git clean deletes untracked files for good.');
      }
      return null;
    case 'config':
      if (rest.includes('--global') || rest.includes('--system')) {
        return ask('This changes git configuration outside this repository.');
      }
      return null;
    default:
      return null;
  }
}

function checkSegment(tokens, state, previous) {
  const command = tokens[0].toLowerCase();
  const sub = tokens[1]?.toLowerCase();
  if (previous && DOWNLOADERS.has(previous) && SHELLS.has(command)) {
    return deny('Piping a download into a shell runs unreviewed code. Download, read, then run it.');
  }
  if (command === 'git') return checkGit(tokens, state);
  const oneOffDownload =
    ['npx', 'pnpx', 'bunx'].includes(command) ||
    (['pnpm', 'yarn'].includes(command) && sub === 'dlx') ||
    (command === 'npm' && (sub === 'exec' || sub === 'x'));
  if (oneOffDownload) {
    return deny(
      'One-off package downloads skip the lockfile and the release-age rules. ' +
        'Add the tool as a devDependency and run it with pnpm exec.',
    );
  }
  const publish =
    (['npm', 'pnpm', 'yarn'].includes(command) && sub === 'publish') ||
    (command === 'dotnet' && sub === 'nuget' && tokens[2] === 'push') ||
    (command === 'nuget' && sub === 'push');
  if (publish) return deny('Packages are published by CI from a release tag, never by hand.');
  if (READERS.has(command) && tokens.slice(1).some(isSecretPath)) {
    return deny('That file holds secrets. Ask the person for the value you need instead of reading it.');
  }
  const showsToken = tokens[2] === 'token' || tokens.includes('--show-token') || tokens.includes('-t');
  if (command === 'gh' && sub === 'auth' && showsToken) {
    return deny('Printing the GitHub token is not allowed. Commands that need it get it from gh on their own.');
  }
  if (sendsDataOut(command, tokens.slice(1))) {
    return ask('This sends data out of this machine. Check what goes out and where before allowing it.');
  }
  if (command === 'gh' && sub === 'auth' && tokens[2] === 'switch') {
    return ask('This changes the active GitHub account for every session and terminal on this machine.');
  }
  if (command === 'gh' && sub === 'pr' && tokens[2] === 'merge') {
    return ask('Merging a pull request is a decision for the person.');
  }
  if (command === 'gh' && sub === 'repo' && tokens[2] === 'delete') {
    return deny('Deleting a repository is not allowed.');
  }
  const has = (test) => tokens.slice(1).some(test);
  const recursiveForce =
    (command === 'rm' &&
      has((t) => shortFlagHas(t, 'r') || shortFlagHas(t, 'R') || t === '--recursive') &&
      has((t) => shortFlagHas(t, 'f') || t === '--force')) ||
    (command === 'remove-item' && has((t) => /^-r(ecurse)?$/i.test(t)) && has((t) => /^-force$/i.test(t)));
  if (recursiveForce) return ask('This deletes files recursively and cannot be undone.');
  return null;
}

// The commands nested in $( … ) and backticks, innermost first, so they are checked like the outer command.
// Text inside single quotes is literal in the shell: a backtick or $( there runs nothing. Blank it out, keeping
// the length, so only real substitutions are found.
function maskSingleQuoted(command) {
  return command.replace(/'[^']*'/g, (quoted) => ' '.repeat(quoted.length));
}

function nestedCommands(command) {
  const found = [];
  const active = maskSingleQuoted(command);
  for (const match of active.matchAll(/`([^`]*)`/g)) found.push(match[1]);
  const stack = [];
  for (let i = 0; i < active.length; i++) {
    if (active[i] === '$' && active[i + 1] === '(') {
      stack.push(i + 2);
      i++;
    } else if (active[i] === ')' && stack.length > 0) {
      found.push(active.slice(stack.pop(), i));
    }
  }
  return found;
}

export function checkCommand(command, currentBranch) {
  let result = null;
  for (const inner of nestedCommands(command)) {
    const verdict = checkCommand(inner, currentBranch);
    if (verdict?.decision === 'deny') return verdict;
    if (verdict && !result) result = verdict;
  }
  const outer = checkSegments(command.replace(/\$\(|`/g, ' '), currentBranch);
  return outer?.decision === 'deny' ? outer : (result ?? outer);
}

function checkSegments(command, currentBranch) {
  const branches = new Map();
  const state = {
    branchFor: (dir) => (branches.has(dir ?? '') ? branches.get(dir ?? '') : currentBranch(dir)),
    switchTo: (dir, branch) => branches.set(dir ?? '', branch),
  };
  let result = null;
  let previous = null;
  for (const { tokens: raw, piped } of parseSegments(command)) {
    const tokens = stripPrelude(raw);
    if (tokens.length === 0) continue;
    const verdict = checkSegment(tokens, state, piped ? previous : null);
    if (verdict?.decision === 'deny') return verdict;
    if (verdict && !result) result = verdict;
    previous = tokens[0].toLowerCase();
  }
  return result;
}

// Permission modes in which an "ask" would not reach the person, so it would run unseen.
const MODES_WITHOUT_ASKING = new Set(['auto', 'bypassPermissions', 'dontAsk']);

// In a mode that does not ask the person, a call that should ask is blocked instead,
// with a reason that says how to go on.
export function applyPermissionMode(verdict, mode) {
  if (verdict?.decision !== 'ask' || !MODES_WITHOUT_ASKING.has(mode)) return verdict;
  return deny(
    `${verdict.reason} In ${mode} mode nobody would be asked, so it is blocked. ` +
      'Ask the person in the conversation; if they agree, they run it themselves or leave that mode first.',
  );
}

export function checkToolCall(input, currentBranch) {
  const tool = input.tool_name;
  const toolInput = input.tool_input ?? {};
  let verdict = null;
  if ((tool === 'Bash' || tool === 'PowerShell') && typeof toolInput.command === 'string') {
    verdict = checkCommand(toolInput.command, currentBranch);
  } else if (tool === 'Read' && isSecretPath(toolInput.file_path ?? '')) {
    verdict = deny('That file holds secrets. Ask the person for the value you need instead of reading it.');
  }
  return applyPermissionMode(verdict, input.permission_mode);
}

function gitBranch(cwd, dir) {
  try {
    const where = dir ? resolve(cwd, dir) : cwd;
    return execFileSync('git', ['-C', where, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

async function main() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const input = JSON.parse(raw || '{}');
  const verdict = checkToolCall(input, (dir) => gitBranch(input.cwd ?? process.cwd(), dir));
  if (verdict?.decision === 'deny') {
    process.stderr.write(`agent-guards: ${verdict.reason}\n`);
    process.exit(2);
  }
  if (verdict?.decision === 'ask') {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'ask',
          permissionDecisionReason: `agent-guards: ${verdict.reason}`,
        },
      }),
    );
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`agent-guards: guard failed, call allowed: ${error.message}\n`);
  });
}
