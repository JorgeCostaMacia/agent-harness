#!/usr/bin/env node
// PreToolUse guard for Claude Code. Reads the hook input on stdin and either lets the call through (exit 0),
// blocks it (exit 2, the reason on stderr) or asks the person (a permissionDecision of "ask" on stdout).

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------------------------------------------
// Verdicts and the reasons they give.
// ---------------------------------------------------------------------------------------------------------------

const deny = (reason) => ({ decision: 'deny', reason });
const ask = (reason) => ({ decision: 'ask', reason });
// The first deny wins; otherwise the first ask.
const merge = (a, b) => (a?.decision === 'deny' ? a : b?.decision === 'deny' ? b : (a ?? b));

// How deep ( ), $( ), backticks and the shells that run code may nest. Deeper, the guard denies the call: it would
// need too much stack to read it, and no ordinary command nests that deep.
const MAX_DEPTH = 50;

const READS_SECRET = 'That file holds secrets. Ask the person for the value you need instead of reading it.';
const DUMPS_ENVIRONMENT =
  'This prints every environment variable, tokens included. Print only the variable you need, by name.';
const PRINTS_CREDENTIAL = 'This prints a stored password or token.';
const DOWNLOAD_RUN = 'Running a download straight away runs unreviewed code. Download it, read it, then run it.';
const DISCARDS_CHANGES = 'This discards uncommitted changes in the working tree.';
const NEVER_REUSED = 'a released version is never reused.';
const THROUGH_PULL_REQUESTS = 'It changes only through pull requests.';
const TOO_DEEP = `The command nests more than ${MAX_DEPTH} levels of ( ), $( ) or shells. Write it with less nesting.`;

class TooDeep extends Error {}

// ---------------------------------------------------------------------------------------------------------------
// Names, branches and paths.
// ---------------------------------------------------------------------------------------------------------------

// Stands in a word for the output of a substitution, which the guard cannot know.
const SUBST = '\u0000';

// A command name without its folder and its .exe.
const commandName = (text) =>
  text
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    .toLowerCase()
    .replace(/\.(exe|cmd|bat)$/, '');

// The entry of a table for a command name, or undefined. Only the table's own keys count: a command named
// constructor or toString must not find what every object inherits.
const own = (table, key) => (Object.hasOwn(table, key) ? table[key] : undefined);

// True when token is a PowerShell parameter name or an unambiguous prefix of it, at least min characters long.
const isParam = (token, name, min = 2) => token.length >= min && name.startsWith(token.toLowerCase());

const PROTECTED_BRANCHES = new Set(['main', 'master', 'develop']);
// main, master and develop, and release/<major>.x, the branch of git-workflow that patches an old major.
const isProtectedName = (name) => PROTECTED_BRANCHES.has(name) || /^release\/\d+\.x$/.test(name ?? '');
const branchOf = (ref) => ref.replace(/^refs\/heads\//, '');
const isProtected = (ref) => isProtectedName(branchOf(ref));
// A tag that a release made or will make: anything under refs/tags/ or tags/ (git reads tags/x as refs/tags/x), a
// whole v version such as v2, v1.5, v4.0.0, v2026.12.03 or v1.5.0-rc.1+build.7, or a version of three numbers such
// as 1.4.0. A pre-release or a build part follows three numbers only, so a work branch such as
// v3-pin-workflows-202612031541 is no tag.
const VERSION = /^(v\d+(\.\d+)*|v?\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?)$/;
const isTagRef = (ref) => /^(refs\/)?tags\//.test(ref) || VERSION.test(ref);
// The name that a push destination or a delete names, and whether it is a tag. git reads heads/x as refs/heads/x and
// tags/x as refs/tags/x, so git push origin HEAD:heads/main pushes to main.
const pushTarget = (ref) =>
  isTagRef(ref)
    ? { name: ref.replace(/^(refs\/)?tags\//, ''), isTag: true }
    : { name: ref.replace(/^(refs\/)?heads\//, ''), isTag: false };
const PUSHES_A_TAG =
  'Pushing a v* tag is a release: it publishes or deploys. ' +
  'Check the tag, its commit and the version with the person first.';

// A folder with $HOME and $PWD written out, or null when it holds a substitution or another variable, whose value
// the guard cannot know.
function knownFolder(path) {
  const folder = path
    .replace(/^(\$HOME|\$\{HOME\}|\$env:(HOME|USERPROFILE)|%USERPROFILE%)(?=$|[\\/])/i, '~')
    .replace(/^(\$PWD|\$\{PWD\}|\$pwd)(?=$|[\\/])/, '.');
  return folder.includes(SUBST) || /\$|%\w+%/.test(folder) ? null : folder;
}

// Joins a path to the folder the command is in; null stands for the session's folder.
function joinPath(base, path) {
  const clean = path.replace(/\\/g, '/');
  const joined = posix.normalize(!base || /^([/~]|[A-Za-z]:)/.test(clean) ? clean : `${base}/${clean}`);
  return joined === '.' ? null : joined;
}

// ---------------------------------------------------------------------------------------------------------------
// Secret files.
// ---------------------------------------------------------------------------------------------------------------

const CREDENTIAL_FILES = new Set([
  '.netrc',
  '_netrc',
  '.git-credentials',
  '.npmrc',
  '.pypirc',
  '.pgpass',
  '.envrc',
  '.htpasswd',
  '.dev.vars',
  'secrets.json',
  'nuget.config',
  'launchsettings.json',
  'credentials.json',
  '.credentials.json',
]);
const SECRET_EXTENSIONS = /\.(pem|key|pfx|p12|crt|cer|ppk|jks|keystore|user|bak|dump|tfstate|tfstate\.backup)$/;
// Everything under these folders, wherever they are.
const CREDENTIAL_FOLDERS = ['.ssh', '.aws', '.config/gcloud'];
// The Azure CLI keeps its tokens in ~/.azure; a repo's .azure/ folder holds pipelines. So .azure/ counts only in
// a home folder, or for the files where the CLI keeps tokens.
const AZURE_HOME = /(^|\/)(~|users\/[^/]+|home\/[^/]+|root)\/\.azure\//;
const AZURE_TOKENS = /^(accesstokens\.json|azureprofile\.json|msal_token_cache\..+|service_principal_entries\..+)$/;
const CREDENTIAL_PATHS = ['.config/gh/hosts.yml', 'github cli/hosts.yml', '.docker/config.json', '.kube/config'];

const cleanPath = (path) => String(path).replace(/["']/g, '').replace(/\\/g, '/').toLowerCase();

// folders: false checks the file name only, for text that may not be a path.
export function isSecretPath(path, { folders = true } = {}) {
  const clean = cleanPath(path);
  const name = posix.basename(clean);
  if (!name || /\.(example|sample|template|dist|pub)$/.test(name)) return false;
  // .env.schema.ts is source code that describes the variables, not a .env file.
  const envFile = /^\.env(\..+)?$/.test(name) && !/\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|py|cs)$/.test(name);
  if (envFile || CREDENTIAL_FILES.has(name) || SECRET_EXTENSIONS.test(name)) return true;
  if (/^appsettings(\..+)?\.json$/.test(name) || /^(service[-_]?account|client[-_]?secret).*\.json$/.test(name)) {
    return true;
  }
  if (/^id_(rsa|dsa|ecdsa|ed25519)$/.test(name)) return true;
  if (!folders) return false;
  if (AZURE_HOME.test(`${clean}/`) || (clean.includes('.azure/') && AZURE_TOKENS.test(name))) return true;
  const segments = `/${clean}/`;
  return CREDENTIAL_FOLDERS.some((d) => segments.includes(`/${d}/`)) || CREDENTIAL_PATHS.some((p) => clean.includes(p));
}

// A word that can be a path: no spaces, or a start that only a path has. "Blocks .aws/ reads" is text.
const isPathLike = (word) => !/\s/.test(word) || /^(~|\/|\\|\.{1,2}[\\/]|[a-z]:[\\/])/i.test(word);

// Files that hold secrets but that a .NET repo commits on purpose: staging them is allowed, reading them is not.
function isCommittedConfig(path) {
  const clean = cleanPath(path);
  const name = posix.basename(clean);
  if (name === 'nuget.config') return !clean.includes('nuget/nuget.config');
  return name === 'launchsettings.json' || /^appsettings(\..+)?\.json$/.test(name);
}

// ---------------------------------------------------------------------------------------------------------------
// Globs. A glob aims at secrets when it matches a secret sample path and no ordinary one, like .e*, *.pem or
// ~/.s*h/*. It is matched with a table over the glob and the sample, in time linear in their lengths.
// ---------------------------------------------------------------------------------------------------------------

// Sample file names, secret and ordinary. Each one is also a sample one and two plain folders down (a/.env,
// a/b/.env), so */.env* and **/*.pem aim at secrets as .env* and *.pem do.
const SAMPLE_NAMES = [
  ...['.env', '.env.local', '.npmrc', '.netrc', '.pgpass', '.git-credentials', '.htpasswd', '.dev.vars', 'id_rsa'],
  ...['server.pem', 'server.key', 'site.pfx', 'site.crt', 'putty.ppk', 'app.jks', 'terraform.tfstate', 'db.dump'],
  ...['db.bak', 'app.csproj.user', 'appsettings.json', 'appsettings.development.json', 'secrets.json'],
  ...['nuget.config', 'launchsettings.json', 'credentials.json'],
  ...['readme.md', 'index.ts', 'package.json', 'main.go', 'app.py', 'program.cs', 'web.config', 'a'],
  // So that *.h* (C headers) and s* are ordinary globs.
  ...['a.h', 'a.hpp', 'a.html', 'style.css', 'setup.py'],
];
const SAMPLE_PATHS = [
  ...SAMPLE_NAMES.flatMap((name) => [name, `a/${name}`, `a/b/${name}`]),
  ...['.ssh/id_rsa', '.ssh/config', '.ssh/known_hosts', '.aws/credentials', '.aws/config', '.azure/config'],
  ...['.config/gcloud/credentials.db', 'gcloud/credentials.db', '.kube/config', '.docker/config.json'],
  ...['.config/gh/hosts.yml', 'gh/hosts.yml'],
  ...['src/index.ts', 'docs/readme.md', '.github/ci.yml', '.vscode/settings.json', '.git/config', '.config/app.json'],
  ...['.cache/a', 'node_modules/a'],
];
const GLOB_CHARS = /[*?[{]/;
// More alternatives than this in braces ({a,b}{c,d}…) is no ordinary path: it counts as aiming at secrets.
const MAX_BRACE_EXPANSIONS = 64;

// The globs that braces expand to ({.env,x} is .env and x), or null when there are too many.
function expandBraces(glob) {
  const pending = [glob];
  const done = [];
  while (pending.length > 0) {
    const text = pending.pop();
    let open = -1;
    let close = -1;
    let comma = false;
    for (let i = 0; i < text.length && close < 0; i++) {
      if (text[i] === '{') [open, comma] = [i, false];
      else if (text[i] === ',') comma ||= open >= 0;
      else if (text[i] === '}' && comma) close = i;
    }
    if (close < 0) done.push(text);
    else {
      const [before, after] = [text.slice(0, open), text.slice(close + 1)];
      // In reverse, so they come off the stack in the order the shell writes them: {origin,main} is origin main.
      for (const choice of text.slice(open + 1, close).split(',').reverse()) pending.push(before + choice + after);
    }
    if (done.length + pending.length > MAX_BRACE_EXPANSIONS) return null;
  }
  return done;
}

// A [class] of a glob, such as [a-z], [!.] or [^0-9], as a test of one character.
function globClass(inner) {
  const negate = /^[!^]/.test(inner);
  const set = negate ? inner.slice(1) : inner;
  const ranges = [];
  for (let k = 0; k < set.length; k++) {
    if (set[k + 1] === '-' && k + 2 < set.length) {
      ranges.push([set[k], set[k + 2]]);
      k += 2;
    } else {
      ranges.push([set[k], set[k]]);
    }
  }
  return (ch) => ch !== '/' && ranges.some(([from, to]) => ch >= from && ch <= to) !== negate;
}

// A glob as a list of tokens that each match one character (a literal, ?, a [class]), or a * that matches a run of
// them. Neither crosses a /.
function globTokens(glob) {
  const tokens = [];
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    const close = c === '[' ? glob.indexOf(']', i + 2) : -1;
    if (c === '*') {
      if (tokens.at(-1) !== '*') tokens.push('*');
    } else if (c === '?') {
      tokens.push((ch) => ch !== '/');
    } else if (close > 0) {
      tokens.push(globClass(glob.slice(i + 1, close)));
      i = close;
    } else {
      tokens.push((ch) => ch === c);
    }
  }
  return tokens;
}

// Matches a glob to a text in time linear in their lengths: reach[j] says the tokens so far can match text[0, j).
function globMatches(tokens, text) {
  if (tokens.filter((t) => t !== '*').length > text.length) return false;
  let reach = [true, ...Array(text.length).fill(false)];
  for (const token of tokens) {
    const next = Array(text.length + 1).fill(false);
    let open = false;
    for (let j = 0; j <= text.length; j++) {
      if (token === '*') {
        if (j > 0 && text[j - 1] === '/') open = false;
        open ||= reach[j];
        next[j] = open;
      } else if (j < text.length && reach[j] && token(text[j])) {
        next[j + 1] = true;
      }
    }
    reach = next;
  }
  return reach[text.length];
}

// The folders before the first wildcard stay as they are: for ~/.s*h/*, the samples are matched against .s*h/* and
// judged under ~/.
function globAimsAtSecret(glob) {
  const segments = glob.split('/');
  const first = segments.findIndex((s) => /[*?[]/.test(s));
  if (first < 0) return false;
  const prefix = segments.slice(0, first).join('/');
  const tokens = globTokens(segments.slice(first).join('/'));
  let secret = false;
  for (const sample of SAMPLE_PATHS) {
    if (!globMatches(tokens, sample)) continue;
    if (!isSecretPath(prefix ? `${prefix}/${sample}` : sample)) return false;
    secret = true;
  }
  return secret;
}

// A path that is a secret, or a glob that aims at one. Braces expand to separate paths first: {.env,a} names .env.
function mentionsSecret(path) {
  const text = String(path);
  if (isSecretPath(text, { folders: isPathLike(text) })) return true;
  const clean = cleanPath(text);
  if (!GLOB_CHARS.test(clean)) return false;
  const paths = expandBraces(clean);
  return !paths || paths.some((p) => (p !== clean && isSecretPath(p)) || globAimsAtSecret(p));
}

// ---------------------------------------------------------------------------------------------------------------
// Arguments: the paths a word names, and the option values that are text, not paths.
// ---------------------------------------------------------------------------------------------------------------

// The paths a word can name: the word, the file after @ (curl -d @x), the value of -Name:value or --name=value,
// and the path after a ref, a host or an index stage (HEAD:.env, host:~/.ssh/id_rsa, :.env). A URL names none.
function pathsIn(word) {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(word)) return [];
  const paths = [word];
  if (word.includes('@')) paths.push(word.slice(word.indexOf('@') + 1));
  const option = /^-[^=:]+[=:](.*)$/s.exec(word);
  if (option) paths.push(option[1]);
  const colon = word.lastIndexOf(':');
  if (colon >= 0 && colon !== 1) paths.push(word.slice(colon + 1));
  return paths;
}

const namesSecret = (word) => pathsIn(word).some(mentionsSecret);

// Options whose value is text or a pattern, never a file the command reads: a title, a message, a filter.
const TEXT_OPTIONS = new Set([
  ...['--title', '--body', '--message', '--notes', '--subject', '--description', '--comment', '--label'],
  ...['--grep', '--author', '--committer', '--format', '--pretty', '--jq', '--template', '--exclude'],
  ...['--exclude-dir', '--test-name-pattern', '--test-skip-pattern'],
]);
// The short forms, which mean other things in other commands.
const TEXT_SHORT_OPTIONS = { gh: ['-t', '-b', '-m', '-n', '-q', '-l'] };

// The arguments without the values of the text options: --title x, --body=x, -m x and the joined -mx.
function withoutTextValues(args, short = []) {
  const kept = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--') return [...kept, ...args.slice(i)];
    const eq = arg.startsWith('--') ? arg.indexOf('=') : -1;
    const name = (eq > 0 ? arg.slice(0, eq) : arg).toLowerCase();
    if (TEXT_OPTIONS.has(name) || short.includes(arg)) {
      if (eq < 0) i++;
    } else if (!short.some((s) => arg.startsWith(s) && !arg.startsWith('--'))) {
      kept.push(arg);
    }
  }
  return kept;
}

// ---------------------------------------------------------------------------------------------------------------
// Parsing. A command becomes a list of segments, one per simple command, split at ; & && || | and newlines. Each
// segment holds its words, its redirects and its heredocs. A word records the commands nested in it, from $( ),
// backticks, <( ), >( ) and ( ), as subs: they run too, so they are checked like the rest. A heredoc body is data,
// unless the segment is a shell that reads it as its program.
// ---------------------------------------------------------------------------------------------------------------

const ESCAPES = { bash: '\\', powershell: '`', cmd: '^' };
// The one-letter escapes of bash's $'…'. \nnn (octal), \xHH, \uHHHH, \UHHHHHHHH and \cX are decoded apart.
const ANSI_C_ESCAPES = {
  ...{ a: '\x07', b: '\b', e: '\x1b', E: '\x1b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' },
  ...{ '\\': '\\', "'": "'", '"': '"', '?': '?' },
};

const newSegment = (piped) => ({ words: [], redirects: [], heredocs: [], piped });

function parse(command, dialect = 'bash', depth = 0) {
  return new Lexer(command, dialect, depth).list(null);
}

// The substitutions in a text that the shell expands, as in an unquoted heredoc or a PowerShell @" "@ string.
function expansions(text, dialect, depth) {
  const word = { text: '', subs: [] };
  new Lexer(text, dialect, depth).readDouble(word, null);
  return word.subs;
}

class Lexer {
  constructor(src, dialect, depth = 0) {
    this.src = src;
    this.i = 0;
    this.depth = depth;
    this.dialect = ESCAPES[dialect] ? dialect : 'bash';
    this.escape = ESCAPES[this.dialect];
    this.bash = this.dialect === 'bash';
    this.ps = this.dialect === 'powershell';
  }

  // Reads segments up to the closing parenthesis (consumed) when closer is ')', up to the closing brace of a
  // PowerShell hashtable when closer is '}', or to the end. s holds what is being read: the segments so far, the
  // heredocs waiting for a newline, the current segment, word and redirect, the parentheses open inside the word
  // (a PowerShell method call) and the PowerShell braces open inside the hashtable.
  list(closer) {
    const s = {
      ...{ segments: [], pending: [], segment: newSegment(false), word: null, redirect: null },
      ...{ parens: 0, braces: 0 },
    };
    while (this.i < this.src.length) {
      const c = this.src[this.i];
      const next = this.src[this.i + 1];
      if (c === ')' && s.parens === 0) {
        this.i++;
        this.endSegment(s, false);
        if (closer === ')') return s.segments;
      } else if (closer === '}' && c === '}' && s.braces === 0) {
        this.i++;
        this.endSegment(s, false);
        return s.segments;
      } else if (!this.readText(s, c, next) && !this.readNested(s, c, next) && !this.readOperator(s, c, next)) {
        this.startWord(s).text += c;
        this.i++;
      }
    }
    this.endSegment(s, false);
    return s.segments;
  }

  startWord(s) {
    return (s.word ??= { text: '', subs: [] });
  }

  endWord(s) {
    if (!s.word) return;
    if (s.redirect) s.segment.redirects.push({ op: s.redirect, word: s.word });
    else s.segment.words.push(s.word);
    s.redirect = null;
    s.word = null;
  }

  endSegment(s, piped) {
    this.endWord(s);
    s.redirect = null;
    if (s.segment.words.length + s.segment.redirects.length > 0) {
      s.segment.dialect = this.dialect;
      s.segments.push(s.segment);
    }
    s.segment = newSegment(piped);
  }

  // Reads the commands up to the closing parenthesis, or the closing brace, one level deeper.
  nested(closer = ')') {
    if (this.depth >= MAX_DEPTH) throw new TooDeep();
    this.depth++;
    const segments = this.list(closer);
    this.depth--;
    return segments;
  }

  nest(s, kind, skip, closer = ')') {
    this.startWord(s);
    this.i += skip;
    s.word.subs.push({ kind, segments: this.nested(closer) });
    s.word.text += SUBST;
  }

  // Records that the next character of the word is a $ that the shell does not expand: in single quotes, $'…', a
  // PowerShell @' '@ string, or after an escape.
  literalDollar(word, c) {
    if (c === '$') (word.literal ??= []).push(word.text.length);
  }

  // Escapes, blanks, comments, quotes, here-strings and PowerShell's ${ } and @{ }. True when it read something.
  readText(s, c, next) {
    const { src } = this;
    if (c === this.escape && next !== undefined) {
      if (next === '\n') this.i += 2;
      else if (next === '\r' && src[this.i + 2] === '\n') this.i += 3;
      else {
        this.literalDollar(this.startWord(s), next);
        s.word.text += next;
        this.i += 2;
      }
    } else if (c === ' ' || c === '\t' || c === '\r') {
      this.endWord(s);
      this.i++;
    } else if (this.ps && c === '<' && next === '#') {
      const end = src.indexOf('#>', this.i + 2);
      this.i = end < 0 ? src.length : end + 2;
    } else if (c === '#' && !s.word && this.dialect !== 'cmd') {
      const end = src.indexOf('\n', this.i);
      this.i = end < 0 ? src.length : end;
    } else if (this.bash && c === '$' && next === "'") {
      this.startWord(s).quoted = true;
      this.i += 2;
      this.readAnsiC(s.word);
    } else if (this.bash && c === '$' && next === '"') {
      // $"…" is a double-quoted string that bash may translate: the $ is not part of the text.
      this.startWord(s).quoted = true;
      this.i += 2;
      this.readDouble(s.word, '"');
    } else if (c === "'" && this.dialect !== 'cmd') {
      this.startWord(s).quoted = true;
      this.i++;
      this.readSingle(s.word);
    } else if (c === '"') {
      this.startWord(s).quoted = true;
      this.i++;
      this.readDouble(s.word, '"');
    } else if (this.ps && c === '@' && (next === "'" || next === '"') && /^[ \t]*\r?\n/.test(src.slice(this.i + 2))) {
      this.startWord(s).quoted = true;
      this.readHereString(s.word, next);
    } else if (this.ps && c === '$' && next === '{') {
      this.readBraces(this.startWord(s));
    } else if (this.ps && c === '@' && next === '{') {
      // A hashtable's values can run commands (@{ a = (git push) }): they are read as commands one level deeper.
      this.nest(s, 'group', 2, '}');
    } else {
      return false;
    }
    return true;
  }

  // $( ), PowerShell's @( ), backticks, <( ) and >( ), and ( ). True when it read something.
  readNested(s, c, next) {
    if ((c === '$' || (this.ps && c === '@')) && next === '(' && this.dialect !== 'cmd') {
      this.nest(s, 'subst', 2);
    } else if (this.bash && c === '`') {
      this.startWord(s);
      this.i++;
      s.word.subs.push(this.readBacktick());
      s.word.text += SUBST;
    } else if (this.bash && (c === '<' || c === '>') && next === '(') {
      this.endWord(s);
      this.nest(s, c === '>' ? 'output' : 'input', 2);
    } else if (c === '(') {
      // PowerShell's [void](git push) casts what the parentheses run; other parentheses in a word are a call.
      if (s.word && !(this.ps && s.word.subs.length === 0 && /^(\[[^\]]*\])+$/.test(s.word.text))) {
        s.parens++;
        s.word.text += c;
        this.i++;
      } else {
        this.nest(s, 'group', 1);
      }
    } else if (c === ')') {
      s.parens--;
      this.startWord(s).text += c;
      this.i++;
    } else {
      return false;
    }
    return true;
  }

  // The operators that end a segment (; & && || | and newlines, PowerShell's { }) and redirects. True when it read
  // something.
  readOperator(s, c, next) {
    if (this.ps && (c === '{' || c === '}')) {
      // The block of ForEach-Object { … } reads the pipeline that leads to it.
      this.endSegment(s, c === '{' && s.segment.piped);
      s.braces += c === '{' ? 1 : -1;
      this.i++;
    } else if (c === '\n') {
      this.endSegment(s, false);
      this.i++;
      this.readHeredocs(s.pending);
    } else if (c === ';') {
      this.endSegment(s, false);
      this.i++;
    } else if (c === '&') {
      this.readAmpersand(s, next);
    } else if (c === '|') {
      this.endSegment(s, next !== '|');
      this.i += next === '|' || next === '&' ? 2 : 1;
    } else if (c === '>' || c === '<') {
      this.readRedirect(s, c);
    } else {
      return false;
    }
    return true;
  }

  // && ends a segment, &> redirects, PowerShell's leading & calls a command, and a lone & runs in the background.
  readAmpersand(s, next) {
    if (next === '&') {
      this.endSegment(s, false);
      this.i += 2;
    } else if (this.bash && next === '>') {
      this.endWord(s);
      this.i += this.src[this.i + 2] === '>' ? 3 : 2;
      s.redirect = '>';
    } else if (this.ps && !s.word && s.segment.words.length === 0) {
      this.i++; // the call operator: & git push runs git push
    } else {
      this.endSegment(s, false);
      this.i++;
    }
  }

  // > >> < 2> *> >&2 2>&1 >| and the heredoc operators << <<- <<<.
  readRedirect(s, c) {
    const { src } = this;
    // A file descriptor before the operator (2>, *>) belongs to the redirect; any other word ends here.
    if (s.word && !s.word.quoted && s.word.subs.length === 0 && /^(\d+|\*)$/.test(s.word.text)) s.word = null;
    else this.endWord(s);
    this.i++;
    if (this.bash && c === '<' && src[this.i] === '<') {
      if (src[this.i + 1] === '<') {
        this.i += 2;
        s.redirect = '<<<';
      } else {
        this.i++;
        this.readHeredocOperator(s.segment, s.pending);
      }
      return;
    }
    let op = c;
    if (src[this.i] === c) op += src[this.i++];
    if (src[this.i] === '&' || src[this.i] === '|') op += src[this.i++];
    if (op.endsWith('&') && /[\d-]/.test(src[this.i] ?? '')) {
      while (/[\d-]/.test(src[this.i] ?? '')) this.i++;
      return;
    }
    s.redirect = op;
  }

  readSingle(word) {
    const { src } = this;
    while (this.i < src.length) {
      const c = src[this.i++];
      if (c === "'") {
        if (!this.ps || src[this.i] !== "'") return;
        this.i++;
      }
      this.literalDollar(word, c);
      word.text += c;
    }
  }

  // Bash's $'…': the text up to the closing quote, with its escapes decoded, so $'ma\x69n' reads as main.
  readAnsiC(word) {
    const { src } = this;
    const digits = (pattern, max) => {
      let text = '';
      while (text.length < max && pattern.test(src[this.i] ?? '')) text += src[this.i++];
      return text;
    };
    while (this.i < src.length) {
      const c = src[this.i++];
      if (c === "'") return;
      if (c !== '\\' || this.i >= src.length) {
        this.literalDollar(word, c);
        word.text += c;
        continue;
      }
      const e = src[this.i++];
      if (Object.hasOwn(ANSI_C_ESCAPES, e)) {
        word.text += ANSI_C_ESCAPES[e];
      } else if (/[0-7]/.test(e)) {
        word.text += String.fromCharCode(parseInt(e + digits(/[0-7]/, 2), 8) & 0xff);
      } else if (e === 'x' || e === 'u' || e === 'U') {
        const hex = digits(/[0-9A-Fa-f]/, { x: 2, u: 4, U: 8 }[e]);
        word.text += hex ? String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff)) : `\\${e}`;
      } else if (e === 'c' && this.i < src.length) {
        word.text += String.fromCharCode(src.charCodeAt(this.i++) & 0x1f);
      } else {
        word.text += `\\${e}`;
      }
    }
  }

  // Reads a double-quoted string up to its terminator, or to the end when there is none (a heredoc body).
  readDouble(word, terminator) {
    const { src } = this;
    while (this.i < src.length) {
      const c = src[this.i];
      const next = src[this.i + 1];
      if (terminator && c === terminator) {
        this.i++;
        if (!this.ps || src[this.i] !== '"') return;
        word.text += '"';
        this.i++;
      } else if (this.bash && c === '\\' && next !== undefined && '$`"\\\n'.includes(next)) {
        this.literalDollar(word, next);
        if (next !== '\n') word.text += next;
        this.i += 2;
      } else if (this.ps && c === '`' && next !== undefined) {
        this.literalDollar(word, next);
        word.text += next;
        this.i += 2;
      } else if (this.dialect !== 'cmd' && c === '$' && next === '(') {
        this.i += 2;
        word.subs.push({ kind: 'subst', segments: this.nested() });
        word.text += SUBST;
      } else if (this.bash && c === '`') {
        this.i++;
        word.subs.push(this.readBacktick());
        word.text += SUBST;
      } else {
        word.text += c;
        this.i++;
      }
    }
  }

  readBacktick() {
    const { src } = this;
    let end = this.i;
    while (end < src.length && src[end] !== '`') end += src[end] === '\\' ? 2 : 1;
    const inner = src.slice(this.i, end).replace(/\\([`\\$])/g, '$1');
    this.i = end + 1;
    if (this.depth >= MAX_DEPTH) throw new TooDeep();
    return { kind: 'subst', segments: parse(inner, 'bash', this.depth + 1) };
  }

  // PowerShell's @' … '@ and @" … "@: the text up to the closing line, expanded only in the double-quoted form.
  readHereString(word, quote) {
    const { src } = this;
    const from = src.indexOf('\n', this.i) + 1;
    let end = src.indexOf(`\n${quote}@`, from - 1);
    if (end < 0) end = src.length;
    const body = src.slice(from, end).replace(/\r$/, '');
    this.i = Math.min(src.length, end + 3);
    if (quote === '"') {
      word.text += body;
      word.subs.push(...expansions(body, 'powershell', this.depth));
      return;
    }
    for (const c of body) {
      this.literalDollar(word, c);
      word.text += c;
    }
  }

  // PowerShell's ${name}: kept as literal text, from the $ up to the matching brace.
  readBraces(word) {
    const { src } = this;
    word.text += src[this.i++];
    let depth = 0;
    do {
      const c = src[this.i++];
      if (c === '{') depth++;
      else if (c === '}') depth--;
      word.text += c;
    } while (this.i < src.length && depth > 0);
  }

  readHeredocOperator(segment, pending) {
    const { src } = this;
    const strip = src[this.i] === '-';
    if (strip) this.i++;
    while (src[this.i] === ' ' || src[this.i] === '\t') this.i++;
    let delimiter = '';
    let quoted = false;
    while (this.i < src.length && !/[\s;&|<>()]/.test(src[this.i])) {
      const c = src[this.i];
      if (c === "'" || c === '"') {
        quoted = true;
        const end = src.indexOf(c, this.i + 1);
        const stop = end < 0 ? src.length : end;
        delimiter += src.slice(this.i + 1, stop);
        this.i = stop + 1;
      } else if (c === '\\') {
        quoted = true;
        delimiter += src[this.i + 1] ?? '';
        this.i += 2;
      } else {
        delimiter += c;
        this.i++;
      }
    }
    pending.push({ segment, delimiter, quoted, strip });
  }

  // After a newline, reads the bodies of the heredocs opened on that line.
  readHeredocs(pending) {
    const { src } = this;
    while (pending.length > 0) {
      const { segment, delimiter, quoted, strip } = pending.shift();
      const lines = [];
      while (this.i < src.length) {
        let end = src.indexOf('\n', this.i);
        if (end < 0) end = src.length;
        const line = src.slice(this.i, end).replace(/\r$/, '');
        this.i = end + 1;
        if ((strip ? line.replace(/^\t+/, '') : line) === delimiter) break;
        lines.push(line);
      }
      const body = lines.join('\n');
      segment.heredocs.push({ body, subs: quoted ? [] : expansions(body, 'bash', this.depth) });
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Words. Wrappers that run the next command (env, sudo, time, nohup, command, xargs, a { group …) and assignments
// before it are stripped, so the guard sees the command they run.
// ---------------------------------------------------------------------------------------------------------------

const ASSIGNMENT = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/s;
const KEYWORDS = new Set(['{', '}', '!', 'if', 'then', 'else', 'elif', 'do', 'while', 'until', 'nohup', 'builtin']);
// The wrappers, and the options of each that take a value; null when none does.
const WRAPPER_VALUES = {
  sudo: /^-[ugpCDrtUTh]$/,
  doas: /^-[uC]$/,
  env: /^(-[uCS]|--unset|--chdir|--split-string)$/,
  nice: /^(-n|--adjustment)$/,
  timeout: /^(-s|-k|--signal|--kill-after)$/,
  xargs: /^-[IdELnPsa]$/,
  exec: /^-a$/,
  time: /^-[fo]$/,
  stdbuf: /^(-[ioe]|--input|--output|--error)$/,
  ionice: /^(-[cnpPu]|--class|--classdata|--pid|--pgid|--uid)$/,
  command: null,
  // winpty is how Git Bash on Windows runs a program that needs a console.
  winpty: null,
  setsid: null,
  chronic: null,
  caffeinate: /^-[tw]$/,
  // flock takes a lock file before the command, as timeout takes a duration.
  flock: /^(-[wE]|--timeout|--wait|--conflict-exit-code)$/,
  // wsl runs the rest in Linux, after -e, --exec or -- or without them.
  wsl: /^(-[du]|--distribution|--user|--cd|--shell-type)$/,
};
// The wrappers that take one more argument before the command: the duration of timeout, the lock of flock.
const WRAPPER_POSITIONAL = new Set(['timeout', 'flock']);

// The empty ( ) of f () { …; }, which the lexer reads as an empty group.
const isEmptyGroup = (word) =>
  word?.text === SUBST && word.subs.length === 1 && word.subs[0].kind === 'group' && word.subs[0].segments.length === 0;

// The number of words that open a function defined on one line, or 0: f() {, f () {, function f { and
// function f() {. The body runs when the function is called, so the guard checks it where it is written.
function functionHead(words) {
  const keyword = words[0]?.text === 'function';
  let i = keyword ? 1 : 0;
  const name = words[i]?.text ?? '';
  if (!/^[A-Za-z_][\w.:-]*(\(\))?$/.test(name)) return 0;
  i++;
  let parens = name.endsWith('()');
  if (!parens && isEmptyGroup(words[i])) {
    parens = true;
    i++;
  }
  if (!keyword && !parens) return 0;
  return words[i]?.text === '{' ? i + 1 : i;
}

// Strips the wrappers and assignments before the command. assigned says that a PowerShell assignment took what the
// command prints, so it prints nothing.
function unwrap(words) {
  const env = {};
  let rest = words;
  let assigned = false;
  for (;;) {
    const text = rest[0]?.text;
    if (text === undefined) return { words: rest, env, assigned };
    const assignment = ASSIGNMENT.exec(text);
    if (assignment) {
      env[assignment[1]] = assignment[2];
      rest = rest.slice(1);
      continue;
    }
    // PowerShell: $out = git push …, $out= git push … and $out=git push … run git push.
    if (text.startsWith('$') && /^[-+*/]?=$/.test(rest[1]?.text ?? '')) {
      rest = rest.slice(2);
      assigned = true;
      continue;
    }
    const glued = /^\$[\w:]+[-+*/]?=(.*)$/s.exec(text);
    if (glued) {
      // The literal $ positions belong to the whole word: the rest of it keeps none, so it reads as expanded.
      rest = glued[1] ? [{ ...rest[0], text: glued[1], literal: undefined }, ...rest.slice(1)] : rest.slice(1);
      assigned = true;
      continue;
    }
    const head = functionHead(rest);
    if (head > 0) {
      rest = rest.slice(head);
      continue;
    }
    const name = commandName(text);
    if (KEYWORDS.has(name)) {
      rest = rest.slice(1);
      continue;
    }
    if (!Object.hasOwn(WRAPPER_VALUES, name)) return { words: rest, env, assigned };
    if (name === 'command' && /^-[vV]/.test(rest[1]?.text ?? '')) return { words: [], env, assigned };
    // flock … -c 'code' runs code with sh -c: shellProgram reads it.
    const flockCode = name === 'flock' && rest.some((w) => /^(-c|--command)(=|$)/.test(w.text));
    if (flockCode) return { words: rest, env, assigned };
    const values = WRAPPER_VALUES[name];
    let i = 1;
    while (i < rest.length && /^-./.test(rest[i].text)) {
      if (values?.test(rest[i].text)) i++;
      i++;
    }
    if (name === 'env') {
      while (i < rest.length && ASSIGNMENT.test(rest[i].text)) {
        const [, key, value] = ASSIGNMENT.exec(rest[i].text);
        env[key] = value;
        i++;
      }
      // env alone prints the environment: keep it as the command.
      if (i >= rest.length) return { words: rest.slice(0, 1), env, assigned };
    }
    if (WRAPPER_POSITIONAL.has(name)) i++;
    rest = rest.slice(i);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Downloads.
// ---------------------------------------------------------------------------------------------------------------

const POWERSHELL_DOWNLOADERS = ['iwr', 'irm', 'invoke-webrequest', 'invoke-restmethod'];
const DOWNLOADERS = new Set(['curl', 'wget', ...POWERSHELL_DOWNLOADERS]);
// PowerShell's (New-Object Net.WebClient).DownloadString(…) downloads too.
const callsDownload = (text) => /download(string|data|file)\(/i.test(text);
const isDownload = (texts) => DOWNLOADERS.has(commandName(texts[0] ?? '')) || texts.some(callsDownload);
// True when a segment downloads something itself.
const segmentDownloads = (segment) => isDownload(unwrap(segment.words).words.map((w) => w.text));

// True when the segments download something, at any depth.
function containsDownload(segments) {
  return segments.some(
    (segment) =>
      segmentDownloads(segment) || segment.words.some((w) => w.subs.some((sub) => containsDownload(sub.segments))),
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Shells and interpreters. A shell, eval or Invoke-Expression runs code from a string argument or from stdin: that
// code is checked like a command of its own. The code of python -c, node -e and the like is checked for the
// secrets it reads.
// ---------------------------------------------------------------------------------------------------------------

const SHELLS = {
  sh: 'bash',
  bash: 'bash',
  zsh: 'bash',
  dash: 'bash',
  ksh: 'bash',
  pwsh: 'powershell',
  powershell: 'powershell',
  cmd: 'cmd',
};

const code = (dialect, words) => ({ dialect, words, code: words.map((w) => w.text).join(' ') });
// The options of watch that take a value.
const WATCH_VALUED = /^(-[nq]|--interval|--equexit|--shotsdir)$/;

// The parameters of pwsh and powershell: the name, its shortest accepted prefix, and whether it takes a value.
const PWSH_PARAMETERS = [
  ['command', 'c'],
  ['configurationfile', 'configurationf', true],
  ['configurationname', 'config', true],
  ['custompipename', 'cus', true],
  ['encodedcommand', 'e'],
  ['encodedarguments', 'encodeda', true],
  ['executionpolicy', 'ex', true],
  ['file', 'f'],
  ['help', 'h'],
  ['inputformat', 'inp', true],
  ['interactive', 'i'],
  ['login', 'l'],
  ['mta', 'mta'],
  ['noexit', 'noe'],
  ['nologo', 'nol'],
  ['noninteractive', 'noni'],
  ['noprofile', 'nop'],
  ['noprofileloadtime', 'noprofilel'],
  ['outputformat', 'o', true],
  ['psconsolefile', 'psc', true],
  ['settingsfile', 'settings', true],
  ['sta', 'sta'],
  ['version', 'v', true],
  ['windowstyle', 'w', true],
  ['workingdirectory', 'wo', true],
];
const PWSH_ALIASES = {
  ec: 'encodedcommand',
  ea: 'encodedarguments',
  ep: 'executionpolicy',
  if: 'inputformat',
  of: 'outputformat',
  wd: 'workingdirectory',
};
const PWSH_VALUED = new Set(PWSH_PARAMETERS.filter(([, , valued]) => valued).map(([name]) => name));

// The pwsh parameter a token names (-NoProfile, -nop, --command, /c, -Exec), or null.
function pwshParameter(token) {
  const match = /^(?:--?|\/)([a-z]+)$/i.exec(token);
  if (!match) return null;
  const name = match[1].toLowerCase();
  if (Object.hasOwn(PWSH_ALIASES, name)) return PWSH_ALIASES[name];
  return PWSH_PARAMETERS.find(([full, min]) => name.startsWith(min) && full.startsWith(name))?.[0] ?? null;
}

// The pipeline item that ForEach-Object passes on: iex $_ runs what came down the pipe.
const PIPELINE_ITEM = /^\$(_|psitem|input)$/i;

// What pwsh or powershell runs: the code after -Command, a -File, or a first argument that is not a parameter.
function pwshProgram(args) {
  const dialect = 'powershell';
  const texts = args.map((w) => w.text);
  for (let i = 0; i < texts.length; i++) {
    const param = pwshParameter(texts[i]);
    if (param === 'command') {
      return texts[i + 1] === '-' ? { dialect, stdin: true } : code(dialect, args.slice(i + 1));
    }
    if (param === 'encodedcommand') return { dialect, encoded: true };
    if (param === 'file') return { dialect, file: args[i + 1] };
    if (PWSH_VALUED.has(param)) {
      if (texts[i + 1] !== undefined && !texts[i + 1].startsWith('-')) i++;
    } else if (!param && !texts[i].startsWith('-')) {
      return /\.ps1$/i.test(texts[i]) ? { dialect, file: args[i] } : code(dialect, args.slice(i));
    }
  }
  return { dialect, stdin: true };
}

// The code after -c or --command (also --command=code) of su, script and flock, which run it with sh -c. script
// also takes -c in a group of flags (-qc).
function dashCCode(command, args) {
  for (const [i, word] of args.entries()) {
    const t = word.text;
    if (t.startsWith('--command=')) return code('bash', [{ ...word, text: t.slice(10), literal: undefined }]);
    if (t === '-c' || t === '--command' || (command === 'script' && /^-[aefqTBIOEo]*c$/.test(t))) {
      return code('bash', args.slice(i + 1, i + 2));
    }
  }
  return null;
}

// What a shell runs: { code } from its arguments, { file } for a script, { stdin } when it reads stdin, or
// { encoded } for code it hides.
function shellProgram(command, words) {
  const args = words.slice(1);
  const texts = args.map((w) => w.text);
  if (command === 'eval') return code('bash', args);
  // trap 'code' EXIT runs the code when the signal comes; trap - EXIT and trap -p run nothing.
  if (command === 'trap') {
    const first = texts[0] === '--' ? 1 : 0;
    if (texts[first] === undefined || texts[first].startsWith('-')) return null;
    return code('bash', args.slice(first, first + 1));
  }
  if (['su', 'script', 'flock'].includes(command)) return dashCCode(command, args);
  // watch runs its arguments with sh -c, so watch 'git push' runs git push as eval would.
  if (command === 'watch') {
    let i = 0;
    while (i < texts.length && /^-./.test(texts[i]) && texts[i] !== '--') i += WATCH_VALUED.test(texts[i]) ? 2 : 1;
    if (texts[i] === '--') i++;
    return code('bash', args.slice(i));
  }
  if (command === 'iex' || command === 'invoke-expression') {
    const rest = args.filter((w) => !isParam(w.text, '-command'));
    const fromPipe = rest.every((w) => PIPELINE_ITEM.test(w.text));
    return fromPipe ? { dialect: 'powershell', stdin: true } : code('powershell', rest);
  }
  const dialect = own(SHELLS, command);
  if (!dialect) return null;
  if (dialect === 'powershell') return pwshProgram(args);
  if (dialect === 'cmd') {
    // Git Bash turns /c into a path, so there it is written //c.
    const at = texts.findIndex((t) => /^\/{1,2}[ck]$/i.test(t));
    return at >= 0 ? code(dialect, args.slice(at + 1)) : { dialect, stdin: true };
  }
  for (let i = 0; i < texts.length; i++) {
    const t = texts[i];
    if (/^[-+][oO]$/.test(t) || t === '--rcfile' || t === '--init-file') i++;
    else if (/^-[A-Za-z]+$/.test(t) && t.includes('c')) return code(dialect, args.slice(i + 1, i + 2));
    else if (/^-[A-Za-z]+$/.test(t) && t.includes('s')) return { dialect, stdin: true };
    else if (!/^[-+]/.test(t)) return { dialect, file: args[i] };
  }
  return { dialect, stdin: true };
}

// Script interpreters: the flag that passes code on the command line, and the options that take a value.
const INTERPRETERS = {
  // -m takes the module, also joined (-mcProfile is the module cProfile, not -c).
  python: { code: ['-c'], valued: ['-W', '-X', '-m'] },
  node: {
    code: ['-e', '--eval', '-p', '--print'],
    valued: ['-r', '--require', '--import', '--loader', '--input-type'],
  },
  // -M and -m take the module joined (-Mstrict), as -I takes its folder.
  perl: { code: ['-e', '-E'], valued: ['-I', '-M', '-m'] },
  ruby: { code: ['-e'], valued: ['-r', '-I'] },
  php: { code: ['-r'], valued: ['-c', '-d'] },
};

const interpreterName = (command) =>
  /^(python[\d.]*|py)$/.test(command) ? 'python' : command === 'nodejs' ? 'node' : command;

// The code that a group of short flags passes: -pe, -le and -uc take the code as the next argument, and a letter of
// code followed by other text has the code joined (-c"print(1)"). A letter that takes a value (-rjson) ends the
// group with its value. undefined when the group passes no code.
function groupedCode(spec, args, i) {
  const t = args[i].text;
  if (!/^-[A-Za-z]/.test(t) || t.startsWith('--')) return undefined;
  const letters = (flags) => flags.filter((f) => /^-[A-Za-z]$/.test(f)).map((f) => f[1]);
  const [codeLetters, valuedLetters] = [letters(spec.code), letters(spec.valued)];
  for (let j = 1; j < t.length; j++) {
    if (valuedLetters.includes(t[j]) || !/[A-Za-z]/.test(t[j])) return undefined;
    if (!codeLetters.includes(t[j])) continue;
    const joined = t.slice(j + 1);
    if ([...joined].every((c) => codeLetters.includes(c))) return args.slice(i + 1, i + 2);
    return [{ ...args[i], text: joined, literal: undefined }];
  }
  return undefined;
}

// What a script interpreter runs. Its code is not shell, so it carries a language and no dialect. Every piece of
// code on the command line counts (perl -Mx -e a -e b); the first argument after the code is the program's own.
function scriptProgram(command, words) {
  const name = interpreterName(command);
  if (name === 'source' || name === '.') return words[1] ? { file: words[1] } : null;
  const spec = own(INTERPRETERS, name);
  if (!spec) return null;
  const args = words.slice(1);
  const found = [];
  for (let i = 0; i < args.length; i++) {
    const t = args[i].text;
    // node --eval=code and --print=code.
    const eq = t.startsWith('--') ? t.indexOf('=') : -1;
    const grouped = spec.code.includes(t) ? undefined : groupedCode(spec, args, i);
    if (spec.code.includes(t)) {
      found.push(...args.slice(i + 1, i + 2));
      i++;
    } else if (eq > 0 && spec.code.includes(t.slice(0, eq))) {
      found.push({ ...args[i], text: t.slice(eq + 1), literal: undefined });
    } else if (grouped) {
      found.push(...grouped);
      if (grouped[0] === args[i + 1]) i++;
    } else if (found.length > 0) {
      if (!t.startsWith('-')) break;
    } else if ((name === 'python' && t === '-m') || (name === 'php' && t === '-f')) {
      return { file: args[i + 1] };
    } else if (t === '-') {
      return { language: name, stdin: true };
    } else if (spec.valued.includes(t)) {
      i++;
    } else if (!t.startsWith('-')) {
      return { file: args[i] };
    }
  }
  return found.length > 0 ? { language: name, words: found } : { language: name, stdin: true };
}

// Code that prints the whole environment, per language: process.env, but not process.env.HOME.
const ENV_DUMPS = {
  node: /\bprocess\.env\b(?!\s*(\??\.|\[))/,
  python: /\bos\.environ\b(?!\s*(\[|\.(get|setdefault|pop)\b))/,
  ruby: /(?<![\w$:])ENV\b(?!\s*(\[|\.fetch\b))/,
  perl: /%ENV\b/,
  php: /\bgetenv\(\s*\)|\$_ENV\b(?!\s*\[)/,
};

// The string literals of a piece of code, in single quotes, double quotes or backticks.
function stringsIn(source) {
  const strings = [];
  for (let i = 0; i < source.length; i++) {
    const quote = source[i];
    if (quote !== "'" && quote !== '"' && quote !== '`') continue;
    let text = '';
    let j = i + 1;
    for (; j < source.length && source[j] !== quote; j++) text += source[j] === '\\' ? (source[++j] ?? '') : source[j];
    strings.push(text);
    i = j;
  }
  return strings;
}

// The code that python -c, node -e and the like run, from the command line or from a heredoc on stdin: a secret
// file it names in a string, or the whole environment.
function checkCode(language, source) {
  if (ENV_DUMPS[language]?.test(source)) return deny(DUMPS_ENVIRONMENT);
  if (stringsIn(source).some((s) => mentionsSecret(s.replace(/^[+<>]+\s*/, '')))) return deny(READS_SECRET);
  return null;
}

// A shell or an interpreter: denies a download it would run, and checks the code it runs.
function checkInterpreter(ctx) {
  const program = shellProgram(ctx.command, ctx.words) ?? scriptProgram(ctx.command, ctx.words);
  if (!program) return null;
  if (program.encoded) return deny('An encoded command hides the code it runs. Pass the code as text with -Command.');
  const runs = [...(program.words ?? []), ...(program.file ? [program.file] : [])];
  const runsDownload = runs.some((w) => callsDownload(w.text) || w.subs.some((sub) => containsDownload(sub.segments)));
  if (runsDownload || (program.stdin && ctx.input.download)) return deny(DOWNLOAD_RUN);
  if (program.language) {
    const sources = program.words ? [program.words.map((w) => w.text).join(' ')] : ctx.input.bodies;
    return sources.reduce((result, source) => merge(result, checkCode(program.language, source)), null);
  }
  if (!program.dialect) return null;
  const inner = ctx.state.deeper();
  if (program.code !== undefined) return evaluate(parse(program.code, program.dialect, inner.depth), inner);
  if (!program.stdin) return null;
  let result = null;
  for (const body of ctx.input.bodies) {
    result = merge(result, evaluate(parse(body, program.dialect, inner.depth), inner.clone()));
  }
  return result;
}

// The parameters of Start-Process that take a value, besides -FilePath and -ArgumentList.
const START_PROCESS_VALUED = [
  ...['workingdirectory', 'windowstyle', 'verb', 'credential', 'environment'],
  ...['redirectstandardoutput', 'redirectstandardinput', 'redirectstandarderror'],
];

// Start-Process git -ArgumentList "push origin main" runs git push origin main: it is checked as that command.
// The arguments come as one string or as a list (push,origin,main).
function checkStartProcess({ command, words, state }) {
  if (!['start-process', 'saps', 'start'].includes(command)) return null;
  let file;
  const args = [];
  for (let i = 1; i < words.length; i++) {
    const text = words[i].text;
    const name = /^-(\w+)/.exec(text)?.[1].toLowerCase();
    if (!name) {
      if (file === undefined) file = text;
      else args.push(text);
    } else if ('filepath'.startsWith(name)) {
      file = words[++i]?.text;
    } else if ('argumentlist'.startsWith(name) || name === 'args') {
      args.push(words[++i]?.text ?? '');
    } else if (START_PROCESS_VALUED.some((param) => param.startsWith(name))) {
      i++;
    }
  }
  if (!file) return null;
  const inner = state.deeper();
  const program = [file, ...args.map((a) => a.replace(/,/g, ' '))].join(' ');
  return evaluate(parse(program, 'powershell', inner.depth), inner);
}

// ---------------------------------------------------------------------------------------------------------------
// Git. checkGit reads the global options and the repository, then hands the subcommand to its rule in GIT_RULES.
// ---------------------------------------------------------------------------------------------------------------

// Reads git's global options: the arguments after them, the -C folder, the -c settings and the repository that
// --git-dir and --work-tree name.
function gitArgs(tokens) {
  let i = 1;
  const git = { dir: null, configs: [], gitDir: undefined, workTree: undefined, help: false };
  while (i < tokens.length && tokens[i].startsWith('-')) {
    const token = tokens[i];
    const eq = token.startsWith('--') ? token.indexOf('=') : -1;
    const name = eq > 0 ? token.slice(0, eq) : token;
    const value = () => (eq > 0 ? token.slice(eq + 1) : (tokens[++i] ?? ''));
    // git --help commit is git help commit: it runs nothing after it.
    if (token === '--help') {
      git.help = true;
      break;
    }
    if (name === '-C') git.dir = joinPath(git.dir, value());
    else if (name === '-c' || name === '--config-env') git.configs.push(value());
    else if (name === '--git-dir') git.gitDir = value();
    else if (name === '--work-tree') git.workTree = value();
    else if (name === '--namespace' || name === '--super-prefix') value();
    i++;
  }
  return { args: tokens.slice(i), ...git };
}

// git accepts an unambiguous prefix of a long option: --no-veri is --no-verify, --amen is --amend. min is the
// length of the shortest prefix that no other option of that command shares.
const isLong = (arg, name, min) => arg.length >= min && name.startsWith(arg.split('=')[0]);
const isNoVerify = (arg) => isLong(arg, '--no-verify', 7);

// Reads the options of a git command: the long ones, the letters of the short ones (-fam is f, a and m), the value
// each valued option takes (joined, after =, or as the next argument) and the positional arguments. A letter in
// optional takes a value only when it is joined (git commit -uno, -S<key>): it ends the group.
function gitOptions(args, { long: valuedLong = [], short: valuedShort = '', optional = '' } = {}) {
  const options = { long: [], short: new Set(), values: [], positionals: [] };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--') {
      options.positionals.push(...args.slice(i + 1));
      break;
    }
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      const name = eq > 0 ? arg.slice(0, eq) : arg;
      options.long.push(name);
      if (eq > 0) options.values.push([name, arg.slice(eq + 1)]);
      else if (valuedLong.includes(name)) options.values.push([name, args[++i] ?? '']);
    } else if (/^-./.test(arg)) {
      for (let j = 1; j < arg.length; j++) {
        options.short.add(arg[j]);
        if (optional.includes(arg[j])) {
          if (j + 1 < arg.length) options.values.push([arg[j], arg.slice(j + 1)]);
          break;
        }
        if (!valuedShort.includes(arg[j])) continue;
        options.values.push([arg[j], j + 1 < arg.length ? arg.slice(j + 1) : (args[++i] ?? '')]);
        break;
      }
    } else {
      options.positionals.push(arg);
    }
  }
  return options;
}

// Whether args hold one of the help flags (names) as a flag: before --, and first or after a word that is not an
// option. After an option, it can be that option's value (git commit -m --help, gh pr comment -b --help), and the
// command runs.
function hasHelpFlag(args, names) {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--') return false;
    if (!names.includes(args[i])) continue;
    const before = args[i - 1];
    if (i === 0 || !before.startsWith('-') || /^--[^=]+=/.test(before) || names.includes(before)) return true;
  }
  return false;
}

// The git commands that read all their arguments with git's option parser, which stops at a --help flag anywhere
// and only prints the usage. git log, git show and the other readers parse their own way, so for them only a
// --help right after the command counts, which git itself turns into git help <command>.
const GIT_HELP_ANYWHERE = new Set([
  ...['push', 'commit', 'merge', 'cherry-pick', 'revert', 'am', 'pull', 'add', 'switch', 'checkout', 'branch'],
  ...['update-ref', 'tag', 'restore', 'reset', 'clean'],
]);

// Whether the git command only shows its help: git --help commit, git commit --help, git branch -h (git prints
// the usage for a lone -h, also in a command such as git grep, where -h is an option), or a --help flag later.
function gitShowsHelp(help, sub, rest) {
  if (help || rest[0] === '--help' || (rest.length === 1 && rest[0] === '-h')) return true;
  return GIT_HELP_ANYWHERE.has(sub) && hasHelpFlag(rest, ['--help']);
}

// Whether the options hold one of the letters, or a prefix of the long name at least min characters long.
const hasOption = ({ short, long }, letters, name, min) =>
  [...letters].some((l) => short.has(l)) || long.some((f) => isLong(f, name, min));

// A refspec pattern such as refs/heads/* that matches a protected branch, release/<major>.x included. git allows one
// * in a pattern.
function patternHitsProtected(pattern) {
  const parts = pattern.split('*');
  if (parts.length > 2) return true;
  const [before, after] = parts;
  const matches = (ref) => ref.length >= pattern.length - 1 && ref.startsWith(before) && ref.endsWith(after);
  const majors = [...(pattern.match(/\d+/g) ?? []), '1'];
  const names = [...PROTECTED_BRANCHES, ...majors.map((major) => `release/${major}.x`)];
  return names.some((name) => matches(name) || matches(`refs/heads/${name}`));
}

// The words that the shell makes of an argument with braces: {main,feat} is main and feat. Empty words drop out.
const braceWords = (arg) => (expandBraces(arg) ?? [arg]).filter((word) => word !== '');

const PUSH_OPTIONS = { long: ['--push-option', '--repo', '--receive-pack', '--exec'], short: 'o' };

function checkPush({ rest, branch }) {
  const options = gitOptions(rest, PUSH_OPTIONS);
  const has = (name, min) => hasOption(options, '', name, min);
  const current = branch();
  const refspecs = options.positionals.flatMap(braceWords).slice(1);
  const isForce =
    options.short.has('f') ||
    options.long.some((f) => isLong(f, '--force', 6) || f.startsWith('--force-')) ||
    has('--mirror', 4) ||
    refspecs.some((p) => p.startsWith('+'));
  if (isForce) return deny('Force pushes rewrite shared history and are not allowed. Push a new commit instead.');
  const isDelete = hasOption(options, 'd', '--delete', 4);
  let pushesTags = has('--tags', 4) || has('--follow-tags', 4);
  if (refspecs.length === 0) {
    if (has('--all', 4) || has('--branches', 4)) {
      return deny('git push --all would push the protected branches too. Push only your branch.');
    }
    if (has('--tags', 4)) return ask(PUSHES_A_TAG);
    if (current && isProtectedName(current)) {
      return deny(`The current branch is ${current}. Changes reach it only through a pull request.`);
    }
    return pushesTags ? ask(PUSHES_A_TAG) : null;
  }
  const prunes = has('--prune', 5);
  for (const [index, spec] of refspecs.entries()) {
    if (spec === 'tag') continue;
    if (spec === ':') {
      return deny('The refspec : pushes every branch that the remote also has, like --all. Push only your branch.');
    }
    const deleting = isDelete || spec.startsWith(':');
    const destination = spec.includes(':') ? spec.slice(spec.indexOf(':') + 1) : spec;
    const named = pushTarget(destination === 'HEAD' || destination === '@' ? (current ?? '') : destination);
    const target = named.name;
    // git push origin tag <name> pushes refs/tags/<name>.
    const isTag = refspecs[index - 1] === 'tag' || named.isTag;
    if ((deleting || prunes) && isTag) {
      return deny(`Deleting the remote tag ${target} is not allowed: ${NEVER_REUSED}`);
    }
    if (!isTag && target.includes('*') && patternHitsProtected(target)) {
      return deny(`The pattern ${spec} pushes the protected branches too, like --all. Push only your branch.`);
    }
    if (!isTag && isProtectedName(target)) {
      return deny(`Pushing to or deleting ${target} is not allowed. ${THROUGH_PULL_REQUESTS}`);
    }
    if (isTag) pushesTags = true;
  }
  return pushesTags ? ask(PUSHES_A_TAG) : null;
}

const COMMIT_OPTIONS = {
  long: [
    ...['--message', '--file', '--reuse-message', '--reedit-message', '--fixup', '--squash', '--author', '--date'],
    ...['--template', '--cleanup', '--trailer', '--pathspec-from-file'],
  ],
  short: 'mFCct',
  // -u<mode> and -S<key-id>: -uno is the untracked mode no, not -u, -n and -o.
  optional: 'uS',
};

// git commit: -n in any group of flags, --amend in any prefix, a message read from a secret file, and a commit on
// a protected branch. The value of -m is a message, so git commit -m "-n" is a plain commit.
function checkCommit({ rest, branch }) {
  const { long, short, values } = gitOptions(rest, COMMIT_OPTIONS);
  if (short.has('n')) return deny('Committing with --no-verify skips the hooks. Fix what the hook reports.');
  if (long.some((f) => isLong(f, '--amend', 4))) return deny('Amending is not allowed. Make a new commit instead.');
  if (values.some(([name, value]) => ['F', '--file', 't', '--template'].includes(name) && mentionsSecret(value))) {
    return deny(READS_SECRET);
  }
  if (isProtectedName(branch())) {
    return deny(`Commits on ${branch()} are not allowed. Create a branch as the repo's workflow says.`);
  }
  return null;
}

const ADDS_COMMITS = ['merge', 'cherry-pick', 'revert', 'am'];
// Each with the shortest prefix that no other option of merge, cherry-pick, revert or am shares: --qui is also
// --quiet, and --ff is an option of its own.
const RESUMES = [
  ['--abort', 4],
  ['--continue', 5],
  ['--quit', 6],
  ['--skip', 4],
  ['--show-current-patch', 4],
];
const resumes = (arg) => RESUMES.some(([name, min]) => isLong(arg, name, min));

// git merge, cherry-pick, revert and am add commits; resuming one, or a fast-forward merge, adds none of its own.
function checkAddsCommits({ sub, rest, branch }) {
  if (rest.some(resumes) || (sub === 'merge' && rest.some((a) => isLong(a, '--ff-only', 5)))) return null;
  if (isProtectedName(branch())) {
    return deny(`git ${sub} adds commits to ${branch()}, which changes only through pull requests.`);
  }
  return null;
}

const PULL_OPTIONS = {
  long: ['--strategy', '--strategy-option', '--depth', '--deepen', '--shallow-since', '--shallow-exclude', '--jobs'],
  short: 'sXjo',
};

// git pull on a protected branch: from its upstream (git pull, git pull origin, git pull origin develop) it only
// brings the branch up to date; naming another branch merges that branch into it.
function checkPull({ rest, branch }) {
  const refspecs = gitOptions(rest, PULL_OPTIONS).positionals.slice(1);
  if (refspecs.length === 0) return null;
  const current = branch();
  if (!isProtectedName(current)) return null;
  const other = refspecs.map((spec) => branchOf(spec.split(':')[0])).find((ref) => ref !== current && ref !== 'HEAD');
  if (other === undefined) return null;
  return deny(`git pull ${other} merges ${other} into ${current}, which changes only through pull requests.`);
}

const SWITCH_OPTIONS = { long: ['--orphan', '--create', '--force-create'], short: 'bBcC' };

// An argument of git checkout that is clearly a file, not a branch: ., ./x, ../x, a folder with a trailing /, or
// a name with an extension (src/a.ts, README.md). A version such as release/1.2, and release/3.x, is a branch.
const isFilePath = (arg) =>
  !/(^|\/)release\/\d+\.x$/.test(arg) &&
  (arg === '.' || /^\.{1,2}[\\/]|[\\/]$/.test(arg) || /\.[A-Za-z][A-Za-z0-9]*$/.test(posix.basename(arg)));
const CREATES_BRANCH = ['-b', '-B', '-c', '-C', '--create', '--force-create', '--orphan'];

// git switch and git checkout: asks before they discard changes, and records the branch they move to.
function checkSwitch({ sub, rest, state, where }) {
  const { long, short, values } = gitOptions(rest, SWITCH_OPTIONS);
  // --forc is ambiguous in git switch (--force, --force-create), so git refuses it; asking costs nothing.
  if (short.has('f') || long.some((f) => isLong(f, '--force', 3) || isLong(f, '--discard-changes', 4))) {
    return ask(DISCARDS_CHANGES);
  }
  const created = values.find(([o]) => CREATES_BRANCH.includes(o.length === 1 ? '-' + o : o));
  if (created) {
    const flag = created[0].length === 1 ? '-' + created[0] : created[0];
    const name = created[1];
    // -C and -B reset a branch that exists, like git branch -f.
    if (['-C', '-B', '--force-create'].includes(flag) && name && isProtected(name)) {
      return deny(`git ${sub} ${flag} ${branchOf(name)} moves ${branchOf(name)}. ${THROUGH_PULL_REQUESTS}`);
    }
    if (name) state.switchTo(where, name);
    return null;
  }
  const dashes = rest.indexOf('--');
  const positionals = (dashes >= 0 ? rest.slice(0, dashes) : rest).filter((a) => a === '-' || !a.startsWith('-'));
  // git checkout <ref> <paths> and git checkout -- <paths> overwrite files; they do not switch.
  if (sub === 'checkout' && (dashes >= 0 || positionals.length > 1 || positionals.some(isFilePath))) {
    return ask(DISCARDS_CHANGES);
  }
  let target = positionals[0];
  // --t is also --theirs in git checkout, and --d also --discard-changes in git switch.
  if (target && (short.has('t') || long.some((f) => isLong(f, '--track', 4)))) target = target.replace(/^[^/]+\//, '');
  if (long.some((f) => isLong(f, '--detach', 4))) target = 'HEAD';
  if (target) state.switchTo(where, target);
  return null;
}

const BRANCH_OPTIONS = {
  long: ['--set-upstream-to', '--contains', '--no-contains', '--merged', '--no-merged', '--points-at', '--format'],
  short: 'u',
};

// git branch: deleting, forcing, renaming or copying onto a protected branch. A rename of one name renames the
// current branch.
function checkBranch({ rest, branch }) {
  const options = gitOptions(rest, BRANCH_OPTIONS);
  const names = options.positionals.flatMap(braceWords).map(branchOf);
  const renamed = () => (names.length === 1 ? [branch() ?? '', names[0]] : names.slice(0, 2));
  let hits = [];
  if (hasOption(options, 'dD', '--delete', 4)) hits = names;
  else if (hasOption(options, 'mM', '--move', 4)) hits = renamed();
  else if (hasOption(options, 'cC', '--copy', 5)) hits = names.slice(-1);
  else if (hasOption(options, 'f', '--force', 6)) hits = names.slice(0, 1);
  const hit = hits.find(isProtected);
  return hit ? deny(`Deleting, moving or renaming ${hit} is not allowed. ${THROUGH_PULL_REQUESTS}`) : null;
}

function checkUpdateRef({ rest }) {
  const { short, positionals } = gitOptions(rest, { short: 'm' });
  const [ref] = positionals;
  if (ref && isProtected(ref)) {
    return deny(`Changing ${branchOf(ref)} by hand is not allowed. ${THROUGH_PULL_REQUESTS}`);
  }
  if (ref && (short.has('d') || positionals.length > 1) && isTagRef(ref)) {
    return deny(`Deleting or moving the tag ${ref} by hand is not allowed: ${NEVER_REUSED} Create a tag with git tag.`);
  }
  return null;
}

const TAG_OPTIONS = {
  long: ['--message', '--file', '--local-user', '--cleanup', '--format', '--sort', '--contains', '--points-at'],
  short: 'mFu',
};

// git tag: deleting or moving a release tag, also in a group of flags such as -fam.
function checkTag({ rest }) {
  const options = gitOptions(rest, TAG_OPTIONS);
  const { positionals } = options;
  const deleting = hasOption(options, 'd', '--delete', 4);
  const hit = deleting ? positionals.find(isTagRef) : hasOption(options, 'f', '--force', 6) && positionals[0];
  if (hit && isTagRef(hit)) {
    return deny(`Deleting or moving the release tag ${hit} is not allowed: ${NEVER_REUSED}`);
  }
  return null;
}

// git -c core.hooksPath=…, the same through GIT_CONFIG_KEY_<n> or GIT_CONFIG_PARAMETERS, and git config that sets
// core.hooksPath or unsets it: they turn the repo's hooks off or replace them.
function setsHooksPath(sub, rest, configs, variables) {
  if (configs.some((c) => /^core\.hookspath(=|$)/i.test(c))) return true;
  const byEnv = ([key, value]) => /^GIT_CONFIG_(KEY_\d+|PARAMETERS)$/i.test(key) && /core\.hookspath/i.test(value);
  if (Object.entries(variables).some(byEnv)) return true;
  const key = sub === 'config' ? rest.findIndex((a) => a.toLowerCase() === 'core.hookspath') : -1;
  if (key < 0 || rest.some((a) => ['--get', '--get-all', 'get'].includes(a))) return false;
  const value = rest.slice(key + 1).some((a) => !a.startsWith('-'));
  return value || rest.some((a) => ['--unset', '--unset-all', '--replace-all', '--add', 'unset'].includes(a));
}

// A pathspec without its magic (:(top)x, :/x), or null for one that excludes files (:!x, :^x, :(exclude)x).
function pathspecPath(arg) {
  const magic = /^:(?:\(([^)]*)\)|([/!^]*))/.exec(arg);
  if (!magic) return arg;
  const words = magic[1] === undefined ? [...magic[2]] : magic[1].split(',');
  if (words.some((w) => ['!', '^', 'exclude'].includes(w.trim().toLowerCase()))) return null;
  return arg.slice(magic[0].length);
}

const GIT_GREP_VALUED = ['-A', '-B', '-C', '-m', '-f', '--max-count', '--max-depth', '--threads', '--context'];

// git grep's arguments without its pattern: the values of -e, or else the first positional argument.
function withoutGrepPattern(args) {
  const kept = [];
  let found = args.includes('-e') || args.includes('-f');
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--') return [...kept, ...args.slice(i)];
    if (arg === '-e') i++;
    else if (GIT_GREP_VALUED.includes(arg)) kept.push(arg, args[++i] ?? '');
    else if (!arg.startsWith('-') && !found) found = true;
    else kept.push(arg);
  }
  return kept;
}

// The arguments of a git command that reads files, without the texts and patterns it searches for (--grep, -S,
// the pattern of git grep) and without the pathspecs that exclude files.
function gitReadArguments(sub, rest) {
  const args = sub === 'grep' ? withoutGrepPattern(rest) : withoutTextValues(rest, ['-S', '-G']);
  return args.map(pathspecPath).filter((a) => a !== null);
}

// In PowerShell a,b is a list: Get-Content .env, README.md reads both files. The items of every list, for the
// rules that look for secret files; in bash a comma is part of the name.
const listItems = (texts, dialect) =>
  dialect === 'powershell' ? texts.flatMap((t) => t.split(',')).filter((t) => t !== '') : texts;

const checkAdd = ({ sub, rest, dialect }) =>
  gitReadArguments(sub, listItems(rest, dialect)).some((a) => mentionsSecret(a) && !isCommittedConfig(a))
    ? deny('That file holds secrets and must never be staged.')
    : null;

const checkGitRead = ({ sub, rest, dialect }) =>
  gitReadArguments(sub, listItems(rest, dialect)).some(namesSecret) ? deny(READS_SECRET) : null;

// git credential-manager get and the other helpers print the stored password or token.
const checkCredentialHelper = ({ rest }) => (rest.includes('get') ? deny(PRINTS_CREDENTIAL) : null);

// The git config options and actions that only read.
const CONFIG_READS = [
  ...['--get', '--get-all', '--get-regexp', '--get-urlmatch', '--get-color', '--get-colorbool'],
  ...['--list', '-l'],
];
const CONFIG_WRITES = ['--unset', '--unset-all', '--add', '--replace-all', '--rename-section', '--remove-section'];

// git config --global or --system, in any prefix, changes configuration outside the repository, unless it only
// reads: --get, --list, git config get or list, or a key without a value.
function checkConfig({ rest }) {
  if (!rest.some((a) => isLong(a, '--global', 4) || isLong(a, '--system', 4))) return null;
  const positionals = rest.filter((a) => !a.startsWith('-'));
  const reads =
    ['get', 'list'].includes(positionals[0]) ||
    rest.some((a) => CONFIG_READS.includes(a)) ||
    (positionals.length === 1 && !rest.some((a) => [...CONFIG_WRITES, '--edit', '-e'].includes(a)));
  return reads ? null : ask('This changes git configuration outside this repository.');
}

const RESTORE_OPTIONS = { long: ['--source', '--pathspec-from-file', '--conflict'], short: 's' };

// git restore discards working-tree changes, unless it only unstages: --staged (-S) without --worktree (-W).
function checkRestore({ rest }) {
  const options = gitOptions(rest, RESTORE_OPTIONS);
  const unstagesOnly = hasOption(options, 'S', '--staged', 4) && !hasOption(options, 'W', '--worktree', 3);
  return unstagesOnly ? null : ask(DISCARDS_CHANGES);
}

// The rule for each git subcommand. Each takes { sub, rest, state, where, branch }, where branch() asks for the
// branch of the repository only when the rule needs it.
const GIT_RULES = {
  push: checkPush,
  commit: checkCommit,
  ...Object.fromEntries(ADDS_COMMITS.map((sub) => [sub, checkAddsCommits])),
  pull: checkPull,
  add: checkAdd,
  ...Object.fromEntries(
    ['diff', 'show', 'log', 'blame', 'annotate', 'cat-file', 'grep', 'format-patch'].map((sub) => [sub, checkGitRead]),
  ),
  switch: checkSwitch,
  checkout: checkSwitch,
  branch: checkBranch,
  'update-ref': checkUpdateRef,
  tag: checkTag,
  stash: ({ rest }) => {
    if (['drop', 'clear'].includes(rest[0])) return ask('This deletes stashed changes for good.');
    // git stash show -p prints a stashed diff, as git diff does.
    return rest[0] === 'show' ? checkGitRead({ sub: 'show', rest: rest.slice(1) }) : null;
  },
  credential: ({ rest }) => (rest[0] === 'fill' ? deny(PRINTS_CREDENTIAL) : null),
  restore: checkRestore,
  reset: ({ rest }) =>
    rest.some((a) => isLong(a, '--hard', 4)) ? ask('git reset --hard discards uncommitted changes.') : null,
  clean: ({ rest }) =>
    hasOption(gitOptions(rest, { short: 'e' }), 'f', '--force', 3)
      ? ask('git clean deletes untracked files for good.')
      : null,
  config: checkConfig,
};

function checkGit({ texts, state, env, dialect }) {
  const { args, dir, gitDir, workTree, configs, help } = gitArgs(texts);
  const [sub, ...rest] = args;
  const where = state.location(dir, {
    gitDir: gitDir ?? env.GIT_DIR ?? state.env.GIT_DIR,
    workTree: workTree ?? env.GIT_WORK_TREE ?? state.env.GIT_WORK_TREE,
  });
  if (setsHooksPath(sub, rest, configs, { ...state.env, ...env })) {
    return deny('Changing core.hooksPath turns the hooks off. Fix what the hook reports.');
  }
  if (rest.some(isNoVerify)) return deny(`git ${sub} --no-verify skips the hooks. Fix what the hook reports.`);
  if (gitShowsHelp(help, sub, rest)) return null;
  const rule = Object.hasOwn(GIT_RULES, sub) ? GIT_RULES[sub] : /^credential-/.test(sub) && checkCredentialHelper;
  if (!rule) return null;
  let usedBranch = false;
  const branch = () => {
    usedBranch = true;
    return state.branchFor(where);
  };
  const verdict = rule({ sub, rest, state, where, branch, dialect });
  // A folder the guard cannot know counts as the session's; say so, so the agent can write the path out.
  const guessed = dir && knownFolder(dir) === null ? dir : state.unknownFolder;
  if (verdict?.decision === 'deny' && usedBranch && guessed) {
    // A substitution is kept as SUBST in the word's text: show it as $(…).
    const shown = guessed.replaceAll(SUBST, '$(…)');
    return deny(
      `${verdict.reason} The guard cannot know the folder of ${shown}, so it used the session's folder. If ` +
        'the command works in another repository, write its path out.',
    );
  }
  return verdict;
}

// ---------------------------------------------------------------------------------------------------------------
// Packages.
// ---------------------------------------------------------------------------------------------------------------

// The options of each package manager that take a value, so the subcommand after them is found: pnpm -r publish,
// pnpm --filter x publish, npm --tag beta publish.
const PUBLISH_VALUED = ['--tag', '--otp', '--registry', '--access'];
const MANAGER_VALUED = {
  npm: [
    ...['-w', '--workspace', '-C', '--prefix', '--loglevel', '--userconfig', '--globalconfig', '--cache', '--scope'],
    ...['--auth-type', '--before', '--omit', '--include', ...PUBLISH_VALUED],
  ],
  pnpm: [
    ...['-F', '--filter', '--filter-prod', '-C', '--dir', '--reporter', '--loglevel', '--workspace-concurrency'],
    ...['--store-dir', '--publish-branch', ...PUBLISH_VALUED],
  ],
  yarn: ['--cwd', '--cache-folder', '--modules-folder', '--network-timeout', '--mutex', ...PUBLISH_VALUED],
  bun: ['-F', '--filter', '--cwd', '-c', '--config', ...PUBLISH_VALUED],
  uv: ['--directory', '--project', '--python', '-p'],
};
const NODE_MANAGERS = ['npm', 'pnpm', 'yarn', 'bun'];
const PUBLISH_TOOLS = ['changeset', 'lerna'];

function subcommands(command, args) {
  const valued = own(MANAGER_VALUED, command) ?? [];
  return args.filter((arg, i) => !arg.startsWith('-') && !valued.includes(args[i - 1])).map((a) => a.toLowerCase());
}

// The installs of npm and yarn: in a repository that pins pnpm they skip its lockfile, its allowBuilds review and
// its release-age wait. A bare yarn installs too.
const NPM_INSTALLS = new Set(['install', 'i', 'in', 'add', 'ci', 'clean-install', 'ic', 'update', 'up', 'upgrade']);
const YARN_INSTALLS = new Set([undefined, 'install', 'add', 'up', 'upgrade']);

// A repository pins pnpm when the folder of the command, or a folder above it up to the git top level, has
// pnpm-lock.yaml or a package.json with packageManager pnpm. In a workspace, both are only at its root.
function pinsPnpm(state) {
  return state.parents(state.cwd).some((folder) => {
    const read = (name) => state.readFile(joinPath(folder, name) ?? name);
    if (read('pnpm-lock.yaml') !== null) return true;
    return /"packageManager"\s*:\s*"pnpm@/.test(read('package.json') ?? '');
  });
}

// The pnpm settings of the release-age wait: as a config key (minimum-release-age, minimumReleaseAgeExclude) and as
// an environment variable (npm_config_minimum_release_age, and the pnpm_config_ form of the same name).
const RELEASE_AGE_KEY = /^minimum-?release-?age(-?exclude)?(=|$)/i;
const RELEASE_AGE_VARIABLE = /^p?npm_config_minimum_release_age(_exclude)?$/i;

// pnpm changes that skip the release-age wait for one run: the --minimum-release-age options of an install, also as
// --config.minimum-release-age=… and in camelCase, the same settings as environment variables, and pnpm audit
// --fix, which since pnpm 12.23 adds each fixed version to minimumReleaseAgeExclude.
function skipsReleaseAge(command, sub, texts, env) {
  if (command !== 'pnpm') return false;
  if (texts.some((t) => /^--(config\.)?minimum-?release-?age(-?exclude)?(=|$)/i.test(t))) return true;
  if (Object.keys(env).some((key) => RELEASE_AGE_VARIABLE.test(key))) return true;
  const fixes = texts.some((t) => t === '--fix' || t.startsWith('--fix='));
  return sub === 'audit' && fixes && !texts.includes('--no-add-release-age-exclusions');
}

// pnpm config set or delete of a release-age setting, or pnpm set (its short form), changes the wait for every run
// after it.
function changesReleaseAge(command, [sub, action, ...rest]) {
  if (command !== 'pnpm') return false;
  if (sub === 'set') return [action, ...rest].some((word) => RELEASE_AGE_KEY.test(word ?? ''));
  if (!['config', 'c'].includes(sub) || !['set', 'delete'].includes(action)) return false;
  return rest.some((word) => RELEASE_AGE_KEY.test(word));
}

// pnpm also installs pn (pnpm) and pnx (pnpm dlx).
const PNPM_ALIASES = { pn: 'pnpm', pnx: 'pnpx' };

function checkPackages(ctx) {
  const { texts, env, state } = ctx;
  const command = own(PNPM_ALIASES, ctx.command) ?? ctx.command;
  const subs = subcommands(command, texts.slice(1));
  const [sub, second] = subs;
  if (skipsReleaseAge(command, sub, texts, { ...state.env, ...env })) {
    return deny(
      'This skips the release-age wait for one run. An exception to the wait is the person\'s decision, written in ' +
        'pnpm-workspace.yaml. For pnpm audit --fix, add --no-add-release-age-exclusions.',
    );
  }
  if (changesReleaseAge(command, subs)) {
    return deny('The release-age wait and its exceptions are the person\'s decision, written in pnpm-workspace.yaml.');
  }
  const asksOnly = texts.some((t) => ['--version', '-v', '--help', '-h'].includes(t));
  const installs =
    (command === 'npm' && NPM_INSTALLS.has(sub)) || (command === 'yarn' && YARN_INSTALLS.has(sub) && !asksOnly);
  if (installs && pinsPnpm(state)) {
    return deny(
      `This repository pins pnpm. ${command} would skip its lockfile, its allowBuilds review and its release-age ` +
        'wait. Use pnpm.',
    );
  }
  const yarnPublish = command === 'yarn' && texts.some((t, i) => t === 'npm' && texts[i + 1] === 'publish');
  const oneOffDownload =
    ['npx', 'pnpx', 'bunx', 'uvx', 'dnx'].includes(command) ||
    (['pnpm', 'yarn'].includes(command) && sub === 'dlx') ||
    // npm create x, and npm init x, which runs create-x, download the starter they run.
    (NODE_MANAGERS.includes(command) && sub === 'create') ||
    (command === 'npm' && (sub === 'init' || sub === 'innit') && second !== undefined) ||
    (command === 'npm' && (sub === 'exec' || sub === 'x')) ||
    (command === 'bun' && sub === 'x') ||
    (command === 'pipx' && sub === 'run') ||
    (command === 'uv' && sub === 'tool' && second === 'run') ||
    (command === 'dotnet' && (sub === 'dnx' || (sub === 'tool' && second === 'exec')));
  if (oneOffDownload) {
    return deny(
      'One-off package downloads skip the lockfile and the release-age rules. ' +
        'Add the tool to the project (a devDependency, a local tool) and run it from there.',
    );
  }
  // changeset publish and lerna publish, run alone or through a package manager (pnpm changeset publish).
  const words = [command, ...subcommands(command, texts.slice(1))];
  const toolPublish = words.some((word, i) => PUBLISH_TOOLS.includes(word) && words[i + 1] === 'publish');
  const publish =
    toolPublish ||
    (NODE_MANAGERS.includes(command) && sub === 'publish') ||
    yarnPublish ||
    (command === 'dotnet' && sub === 'nuget' && second === 'push') ||
    (command === 'nuget' && sub === 'push');
  // A dry run only shows what would be published.
  const dryRun = texts.some((t) => t === '--dry-run' || t === '--dry-run=true');
  if (publish && !dryRun) return deny('Packages are published by CI, never by hand.');
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Secrets that a command reads.
// ---------------------------------------------------------------------------------------------------------------

// Commands that may name a secret file without printing it: they list, test, create, write, delete or use it.
const USES_WITHOUT_READING = new Set([
  ...['ls', 'dir', 'stat', 'file', 'test', '[', '[[', 'touch', 'chmod', 'chown', 'icacls', 'attrib', 'realpath'],
  ...['readlink', 'basename', 'dirname', 'echo', 'printf', 'find', 'mkdir', 'tee', 'rm', 'del', 'erase', 'unlink'],
  ...['cd', 'chdir', 'pushd', 'ssh', 'ssh-add', 'ssh-keygen', 'ssh-copy-id'],
  ...['test-path', 'get-item', 'gi', 'get-childitem', 'gci', 'get-acl', 'new-item', 'ni', 'set-content'],
  ...['add-content', 'out-file', 'remove-item', 'ri', 'set-location', 'sl', 'push-location', 'write-host'],
  ...['write-output'],
]);
const COPIES = new Set(['cp', 'copy', 'copy-item', 'cpi', 'mv', 'move', 'move-item', 'mi', 'ln', 'install']);
const SEARCHES = new Set(['grep', 'egrep', 'fgrep', 'rg', 'ag', 'ack', 'findstr', 'select-string', 'sls']);
// Options whose file a program loads without printing it.
const LOADS_FILE = ['--env-file', '--kubeconfig'];

// The parameters of Select-String that take a value, with the length of their shortest unambiguous prefix: the
// pattern is the first argument that is not one of these values (Select-String -Path .env KEY).
const SELECT_STRING_VALUED = [
  ...[['-path', 5], ['-literalpath', 4], ['-pspath', 4], ['-lp', 3], ['-include', 4], ['-exclude', 3]],
  ...[['-encoding', 3], ['-context', 3], ['-culture', 3], ['-inputobject', 4]],
];
const selectStringValued = (arg) => SELECT_STRING_VALUED.some(([name, min]) => isParam(arg, name, min));

// rg -g '!*.pem' and --glob='!*.pem' leave files out; a glob without ! picks the files rg reads.
const RG_GLOB = /^(-g|--glob|--iglob)$/;
function withoutRgExclusions(args) {
  const kept = [];
  for (let i = 0; i < args.length; i++) {
    if (RG_GLOB.test(args[i]) && (args[i + 1] ?? '').startsWith('!')) i++;
    else if (!/^--i?glob=!/.test(args[i])) kept.push(args[i]);
  }
  return kept;
}

// The arguments that name files a command reads: without the search pattern of grep and the like, the destination
// of a copy, the values of text options, and the files that --env-file and the like only load.
function readArguments(command, args) {
  const identity = command === 'scp' || command === 'sftp';
  let kept = withoutTextValues(command === 'rg' ? withoutRgExclusions(args) : args, own(TEXT_SHORT_OPTIONS, command));
  kept = kept.filter(
    (arg, i, list) =>
      !LOADS_FILE.includes(list[i - 1]) &&
      !(arg.includes('=') && LOADS_FILE.includes(arg.split('=')[0])) &&
      !(identity && list[i - 1] === '-i'),
  );
  if (SEARCHES.has(command)) {
    const powershell = command === 'select-string' || command === 'sls';
    const named = (arg) =>
      powershell ? isParam(arg, '-pattern', 4) : ['-e', '--regexp', '-f', '--file'].includes(arg);
    const at = kept.findIndex(named);
    if (at >= 0) kept = kept.filter((_, i) => i !== at + 1 || /^(-f|--file)$/.test(kept[at]));
    else {
      const isValue = (i) => powershell && i > 0 && selectStringValued(kept[i - 1]);
      const pattern = kept.findIndex(
        (arg, i) => !arg.startsWith('-') && !(command === 'findstr' && arg.startsWith('/')) && !isValue(i),
      );
      kept = kept.filter((_, i) => i !== pattern);
    }
  }
  if (COPIES.has(command)) {
    const destination = kept.findIndex((arg) => isParam(arg, '-destination', 4) || arg === '-t');
    if (destination >= 0) kept = kept.filter((_, i) => i !== destination + 1);
    else kept = kept.filter((_, i) => i !== kept.findLastIndex((arg) => !arg.startsWith('-')));
  }
  return kept;
}

const readsSecret = (command, texts) => readArguments(command, texts.slice(1)).some(namesSecret);

// PowerShell's [IO.File]::ReadAllText(path) and the other .NET calls that read or copy a file.
const FILE_READS = /^\[(system\.)?io\.file\]::(readall(text|lines|bytes)|readlines|open(read|text)?|copy)\((.*)\)/is;
// The find actions that run a command on each file.
const FIND_EXEC = /^-(exec|execdir|ok|okdir)$/;

// find … -exec cat {} \; reads the files that find names: a secret, a glob that aims at one, or a secret folder.
function findReadsSecret(args) {
  for (let i = 0; i < args.length; i++) {
    if (!FIND_EXEC.test(args[i])) continue;
    const end = args.findIndex((a, j) => j > i && (a === ';' || a === '+'));
    const run = args.slice(i + 1, end < 0 ? args.length : end);
    const command = commandName(run[0] ?? '');
    if (!USES_WITHOUT_READING.has(command) && (args.slice(0, i).some(mentionsSecret) || readsSecret(command, run))) {
      return true;
    }
  }
  return false;
}

// dotnet user-secrets list prints the secrets of a project; set, remove and clear do not print them.
function listsUserSecrets(command, texts) {
  const at = texts.indexOf('user-secrets');
  if (command !== 'dotnet' || at < 0) return false;
  const args = texts.slice(at + 1);
  const valued = ['-p', '--project', '--id', '-c', '--configuration'];
  return args.find((a, i) => !a.startsWith('-') && !valued.includes(args[i - 1]))?.toLowerCase() === 'list';
}

// A < redirect from a secret file: cat < .env, and $(< .env), which bash reads as cat .env.
const redirectsSecret = (redirects) => redirects.some((r) => r.op === '<' && mentionsSecret(r.word.text));

// The commands that list files by name, which a later command in the pipe can read: find, ls, Get-ChildItem.
const LISTS_FILES = new Set([
  ...['find', 'fd', 'ls', 'dir', 'echo', 'printf', 'get-childitem', 'gci', 'get-item', 'gi', 'write-output'],
]);
// The PowerShell commands that read the files a pipe passes them: Get-ChildItem .env | Get-Content.
const READS_PIPED_FILES = new Set(['get-content', 'gc', 'cat', 'type', 'select-string', 'sls', 'copy-item', 'cpi']);

// True when a command that lists files names a secret, or a glob that aims at one: find . -name '.env*'.
const listsSecret = (command, texts) => LISTS_FILES.has(command) && texts.slice(1).some(mentionsSecret);

// The files that an earlier command in the pipe lists reach this one as arguments: through xargs, or as the
// pipeline input of a PowerShell command that reads files.
const readsPipedFiles = ({ command, dialect, viaXargs }) =>
  (viaXargs && !USES_WITHOUT_READING.has(command)) || (dialect === 'powershell' && READS_PIPED_FILES.has(command));

function checkSecrets(ctx) {
  const { command, texts, redirects, dialect } = ctx;
  if (redirectsSecret(redirects)) return deny(READS_SECRET);
  if (listsUserSecrets(command, texts)) return deny(READS_SECRET);
  const call = FILE_READS.exec(texts[0]);
  if (call && call[5].split(',').some((arg) => mentionsSecret(arg.trim()))) return deny(READS_SECRET);
  if (command === 'find' && findReadsSecret(texts.slice(1))) return deny(READS_SECRET);
  if (ctx.input.secrets && readsPipedFiles(ctx)) return deny(READS_SECRET);
  if (USES_WITHOUT_READING.has(command)) return null;
  return readsSecret(command, listItems(texts, dialect)) ? deny(READS_SECRET) : null;
}

// The text of a word with each $ that the shell does not expand ('$TOKEN', \$TOKEN) put out of the way, so it
// names no variable.
const LITERAL_DOLLAR = '\u0001';
const expandedText = (word) =>
  word.literal ? [...word.text].map((c, i) => (word.literal.includes(i) ? LITERAL_DOLLAR : c)).join('') : word.text;

// env, printenv, export, set and declare with no names print the whole environment; so do PowerShell's env: drive,
// alone or with a wildcard (env:*TOKEN*), and [Environment]::GetEnvironmentVariables().
function checkEnvironment({ command, texts, words, assigned }) {
  const args = texts.slice(1);
  const dumps =
    (['env', 'printenv'].includes(command) && args.every((a) => a.startsWith('-'))) ||
    (command === 'export' && args.every((a) => a === '-p')) ||
    (command === 'set' && args.length === 0) ||
    (['declare', 'typeset'].includes(command) && args.every((a) => /^-[px]+$/.test(a))) ||
    args.some((a) => /^env:[\\/]?([^\\/]*[*?[][^\\/]*)?$/i.test(a)) ||
    texts.some((t) => /getenvironmentvariables\(/i.test(t));
  if (dumps) return deny(DUMPS_ENVIRONMENT);
  // $t = $env:GH_TOKEN keeps what it would print in a variable: it prints nothing.
  if (assigned) return null;
  return printsSecretVariable(command, words.map(expandedText)) ? deny(PRINTS_SECRET_VARIABLE) : null;
}

const PRINTS_SECRET_VARIABLE =
  'This prints a variable that holds a token, a password or a key. Commands that need it read it on their own.';
// A variable that holds a secret, by its name: GITHUB_TOKEN, NPM_TOKEN, DB_PASSWORD, OPENAI_API_KEY.
const isSecretVariable = (name) => /TOKEN|SECRET|PASSWORD|API_KEY|PRIVATE_KEY|CREDENTIAL/i.test(name);
const PRINTERS = new Set(['echo', 'printf', 'print', 'write-output', 'write', 'write-host', 'out-host']);
const READS_ENV_DRIVE = new Set(['get-childitem', 'gci', 'dir', 'ls', 'get-item', 'gi', 'get-content', 'gc', 'cat']);

// The variables a word expands: $NAME, ${NAME}, $env:NAME, ${env:NAME} and %NAME%.
const variablesIn = (text) =>
  [...text.matchAll(/\$\{?(?:env:)?([A-Za-z_]\w*)|%([A-Za-z_]\w*)%/gi)].map((m) => m[1] ?? m[2]);

// echo $GH_TOKEN, printenv GH_TOKEN, Get-Item env:GH_TOKEN, a bare $env:GH_TOKEN (PowerShell prints it) and
// [Environment]::GetEnvironmentVariable('GH_TOKEN') print a secret. curl -H "token $GH_TOKEN" only uses it.
function printsSecretVariable(command, texts) {
  const args = texts.slice(1);
  const drive = (arg) => /^env:[\\/]?(\w+)$/i.exec(arg)?.[1] ?? '';
  const call = texts.map((t) => /getenvironmentvariable\(\s*["']?(\w+)/i.exec(t)?.[1] ?? '');
  return (
    (PRINTERS.has(command) && args.some((a) => variablesIn(a).some(isSecretVariable))) ||
    (command === 'printenv' && args.some(isSecretVariable)) ||
    (READS_ENV_DRIVE.has(command) && args.some((a) => isSecretVariable(drive(a)))) ||
    variablesIn(texts[0]).some(isSecretVariable) ||
    call.some(isSecretVariable)
  );
}

// ---------------------------------------------------------------------------------------------------------------
// GitHub CLI.
// ---------------------------------------------------------------------------------------------------------------

// The gh commands that change data on GitHub without gh api. gh pr create and gh issue create in this repository
// are part of the workflow and stay allowed; gh pr merge and gh release delete ask on their own.
const GH_WRITES = {
  issue: ['close', 'edit', 'comment', 'delete', 'transfer', 'lock'],
  pr: ['close', 'review', 'comment', 'edit'],
  release: ['create', 'edit', 'upload', 'delete-asset'],
  repo: ['edit', 'create', 'rename', 'archive'],
  secret: ['set', 'delete', 'remove'],
  variable: ['set', 'delete', 'remove'],
  workflow: ['run', 'enable', 'disable'],
  label: ['create', 'edit', 'delete'],
};

// The gh commands where -h is an option and not the help: --hostname in gh auth, --host in gh config, --homepage
// in gh repo create and gh repo edit.
const GH_OWN_H = new Set(['auth', 'config', 'repo create', 'repo edit']);

// The flags that gh takes before the command or between the command and its action, with a value: gh -R o/r pr
// merge 1 and gh pr --repo o/r merge 1 are gh pr merge.
const GH_VALUED_FLAGS = ['-R', '--repo', '--hostname'];

// The command and the action of a gh call, and the index of the command in texts.
function ghCommand(texts) {
  const found = [];
  for (let i = 1; i < texts.length && found.length < 2; i++) {
    if (GH_VALUED_FLAGS.includes(texts[i])) i++;
    else if (!texts[i].startsWith('-')) found.push(i);
  }
  return { sub: texts[found[0]], action: texts[found[1]], at: found[0] ?? texts.length };
}

// gh auth status --show-token, -t, --show-token=true, -t=true, and -t in a group of flags (-at). -h takes the host
// as its value, so a t after it is part of that value.
function showsGhToken(texts) {
  return texts.some((t) => {
    const long = /^--show-token(?:=(.*))?$/.exec(t);
    if (long) return long[1] === undefined || long[1].toLowerCase() !== 'false';
    const short = /^-t=(.*)$/.exec(t);
    if (short) return short[1].toLowerCase() !== 'false';
    if (!/^-[A-Za-z]+$/.test(t)) return false;
    const letters = t.slice(1);
    const host = letters.indexOf('h');
    return letters.slice(0, host < 0 ? letters.length : host).includes('t');
  });
}

function checkGh({ command, texts, state }) {
  if (command !== 'gh') return null;
  const { sub, action, at } = ghCommand(texts);
  // gh pr merge --help prints the help and runs nothing.
  const helpFlags = GH_OWN_H.has(sub) || GH_OWN_H.has(`${sub} ${action}`) ? ['--help'] : ['--help', '-h'];
  if (hasHelpFlag(texts.slice(1), helpFlags)) return null;
  const showsToken =
    (sub === 'auth' && (action === 'token' || showsGhToken(texts))) ||
    (sub === 'config' && action === 'get' && texts.includes('oauth_token'));
  if (showsToken) {
    return deny('Printing the GitHub token is not allowed. Commands that need it get it from gh on their own.');
  }
  if (sub === 'auth' && action === 'switch') {
    return ask('This changes the active GitHub account for every session and terminal on this machine.');
  }
  if (sub === 'pr' && action === 'merge') {
    // --delete-branch deletes the head branch, which is develop in a repository that still has one. In git-workflow the
    // repository deletes a merged head branch on its own. -d also joins the other boolean flags of gh pr merge (-m, -s,
    // -r) in one group, such as -sd.
    const deletesBranch = texts.some((t) => /^--delete-branch(=true)?$/.test(t) || /^-[msr]*d[msrd]*$/.test(t));
    if (deletesBranch) {
      return deny(
        'gh pr merge --delete-branch deletes the head branch, which can be develop. ' +
          'Merge without it: the repository deletes a merged head branch on its own.',
      );
    }
    return ask('Merging a pull request is a decision for the person.');
  }
  if (sub === 'repo' && action === 'delete') return deny('Deleting a repository is not allowed.');
  if (sub === 'gist' && (action === 'create' || action === 'new')) {
    return ask('This uploads files to a gist on GitHub. Check what goes out before allowing it.');
  }
  if (sub === 'release' && action === 'delete') {
    if (texts.some((t) => t === '--cleanup-tag' || t === '--cleanup-tag=true')) {
      return deny(`Deleting a release tag is not allowed: ${NEVER_REUSED}`);
    }
    return ask('Deleting a release is a decision for the person.');
  }
  if (sub === 'api') return checkGhApi(texts.slice(at + 1), (path) => state.readFile(joinPath(state.cwd, path) ?? '.'));
  const otherRepo = texts.some((t) => t === '-R' || t === '--repo' || t.startsWith('--repo='));
  if (own(GH_WRITES, sub)?.includes(action) || (sub === 'issue' && action === 'create' && otherRepo)) {
    return ask(`gh ${sub} ${action} changes data on GitHub that other people see. Check it before allowing it.`);
  }
  return null;
}

const GH_API_VALUED = ['-H', '--header', '-q', '--jq', '-t', '--template', '--hostname', '--cache', '-p', '--preview'];

// gh api: a write (POST, PUT, PATCH, or fields without a method) asks; a GraphQL query without a mutation does not,
// and neither does linking a sub-issue. Deleting a repository, a protected branch or a tag is denied, like gh repo
// delete and git push --delete. readFile gives the text of a local file, or null: -F query=@q.graphql sends that
// file, so a mutation in it asks too, and a file it cannot read asks.
function checkGhApi(args, readFile) {
  let method = null;
  let endpoint = null;
  let input = false;
  const fields = [];
  // -F and --field read @file values; -f and --raw-field send the text as it is.
  const fieldText = (typed, field) => {
    const file = typed ? /^[^=]*=@(.+)$/s.exec(field)?.[1] : undefined;
    return file === undefined ? field : (readFile(file) ?? 'mutation (a file the guard could not read)');
  };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const long = /^(--[a-z-]+)=(.*)$/s.exec(arg);
    const short = /^(-[XfF])(.+)$/s.exec(arg);
    const [name, inline] = long ? [long[1], long[2]] : short ? [short[1], short[2]] : [arg, undefined];
    const value = () => inline ?? args[++i] ?? '';
    if (name === '-X' || name === '--method') method = value().toUpperCase();
    else if (['-f', '-F', '--field', '--raw-field'].includes(name)) {
      fields.push(fieldText(name === '-F' || name === '--field', value()));
    }
    else if (name === '--input') input = Boolean(value());
    else if (GH_API_VALUED.includes(name)) value();
    else if (!arg.startsWith('-') && endpoint === null) endpoint = arg;
  }
  method ??= fields.length > 0 || input ? 'POST' : 'GET';
  // gh api also takes the whole URL (https://api.github.com/repos/…, and /api/v3/ on GitHub Enterprise), and a
  // trailing / names the same endpoint.
  const path = (endpoint ?? '')
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/^\//, '')
    .replace(/^api\/v3\//, '')
    .split('?')[0]
    .replace(/\/+$/, '');
  const isRepository = /^repos\/[^/]+\/[^/]+\/?$/.test(path);
  if (method === 'DELETE' && isRepository) return deny('Deleting a repository is not allowed.');
  if (method === 'DELETE' || method === 'PATCH') {
    // PATCH on a ref moves it, DELETE removes it.
    const verb = method === 'DELETE' ? 'Deleting' : 'Moving';
    const ref = /^repos\/[^/]+\/[^/]+\/git\/(refs\/.+)$/.exec(path)?.[1];
    if (ref?.startsWith('refs/heads/') && isProtected(ref)) {
      return deny(`${verb} ${branchOf(ref)} is not allowed. ${THROUGH_PULL_REQUESTS}`);
    }
    if (ref?.startsWith('refs/tags/')) return deny(`${verb} the tag ${ref.slice(10)} is not allowed: ${NEVER_REUSED}`);
  } else if (method === 'GET' || method === 'HEAD') {
    return null;
  } else if (method === 'POST' && /^repos\/[^/]+\/[^/]+\/issues\/\d+\/sub_issues$/.test(path)) {
    return null; // links a sub-issue, as create-backlog does after the person approved the backlog
  } else if (path === 'graphql' && !input && !fields.some((f) => /\bmutation\b/i.test(f))) {
    return null;
  }
  return ask('This changes data on GitHub through its API. Check the call before allowing it.');
}

// ---------------------------------------------------------------------------------------------------------------
// Data leaving the machine, and recursive deletes.
// ---------------------------------------------------------------------------------------------------------------

// curl's short flags are case-sensitive: -d, -F and -T upload, while -f (fail) and -t (telnet option) do not.
// Short flags join (-sd x, -dx): a flag that takes a value ends the group.
const UPLOAD_LETTERS = new Set(['d', 'F', 'T']);
const CURL_VALUED_LETTERS = new Set('AbcCDeEHKmoPQrtuUwxXyYz'.split(''));
const WRITE_METHODS = /^(post|put|patch)$/i;
// Besides these, every --data* flag uploads: --data, --data-ascii, --data-binary, --data-raw, --data-urlencode.
const UPLOAD_LONG_FLAGS = new Set([
  '--form',
  '--form-string',
  '--upload-file',
  '--json',
  '--post-data',
  '--post-file',
  '--body-data',
  '--body-file',
]);

// curl and wget: an upload flag, or a POST, PUT or PATCH method. wget's short flags upload nothing.
function uploadsWithCurl(args, shortFlags) {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      const name = (eq > 0 ? arg.slice(0, eq) : arg).toLowerCase();
      if (UPLOAD_LONG_FLAGS.has(name) || name.startsWith('--data')) return true;
      const method = eq > 0 ? arg.slice(eq + 1) : (args[i + 1] ?? '');
      if ((name === '--request' || name === '--method') && WRITE_METHODS.test(method)) return true;
    } else if (shortFlags && /^-[A-Za-z]/.test(arg)) {
      for (let j = 1; j < arg.length; j++) {
        if (UPLOAD_LETTERS.has(arg[j])) return true;
        if (arg[j] === 'X' && WRITE_METHODS.test(arg.slice(j + 1) || (args[i + 1] ?? ''))) return true;
        if (CURL_VALUED_LETTERS.has(arg[j])) break;
      }
    }
  }
  return false;
}

// Invoke-WebRequest and Invoke-RestMethod: -Body, -InFile, -Form or a write method, in any prefix and in the
// -Name:value form.
function uploadsWithPowerShell(args) {
  return args.some((arg, i) => {
    const match = /^(-[A-Za-z]+)(?::(.*))?$/s.exec(arg);
    if (!match) return false;
    const [, name, inline] = match;
    if (['-body', '-infile', '-form'].some((param) => isParam(name, param, 3))) return true;
    return isParam(name, '-method', 3) && WRITE_METHODS.test(inline ?? args[i + 1] ?? '');
  });
}

// An scp or rsync path on another host: host:path or user@host:path, with no / or \ before the colon. A drive
// letter (C:\x) is local.
function isRemotePath(arg) {
  const colon = arg.indexOf(':');
  return colon > 0 && !/[/\\]/.test(arg.slice(0, colon)) && !/^[a-z]:/i.test(arg);
}

// A command that sends data out of the machine: an upload with curl, wget or PowerShell, a copy to a remote host,
// or a raw socket.
function sendsDataOut(command, args) {
  if (command === 'curl' || command === 'wget') return uploadsWithCurl(args, command === 'curl');
  if (POWERSHELL_DOWNLOADERS.includes(command)) return uploadsWithPowerShell(args);
  if (['scp', 'rsync'].includes(command)) return args.some(isRemotePath);
  return ['nc', 'ncat', 'netcat', 'socat'].includes(command);
}

function checkUploads({ command, texts }) {
  if (sendsDataOut(command, texts.slice(1))) {
    return ask('This sends data out of this machine. Check what goes out and where before allowing it.');
  }
  return null;
}

const REMOVERS = new Set(['rm', 'remove-item', 'ri', 'del', 'erase', 'rd', 'rmdir']);

// rm -r in its bash and PowerShell forms (rm is Remove-Item in PowerShell, -r is a prefix of -Recurse), with or
// without force, cmd's /s, and find -delete or find -exec rm -r.
function deletesRecursively(command, args) {
  if (command === 'find') {
    if (args.includes('-delete')) return true;
    const exec = args.findIndex((a) => FIND_EXEC.test(a));
    return exec >= 0 && deletesRecursively(commandName(args[exec + 1] ?? ''), args.slice(exec + 2));
  }
  if (!REMOVERS.has(command)) return false;
  if (['rmdir', 'rd', 'del', 'erase'].includes(command) && args.some((a) => /^\/s$/i.test(a))) return true;
  const recurse = (arg) => isParam(arg.split(':')[0], '-recurse', 2) && !/:\$false$/i.test(arg);
  return args.some((a) => (/^-[fiIrRdv]+$/.test(a) && /[rR]/.test(a)) || a === '--recursive' || recurse(a));
}

function checkDeletes({ command, texts }) {
  if (deletesRecursively(command, texts.slice(1))) return ask('This deletes files recursively and cannot be undone.');
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Evaluation. The segments run in order; what a segment changes (the folder, git variables, a branch switch) holds
// for the ones after it, and what it prints feeds the next one in a pipe.
// ---------------------------------------------------------------------------------------------------------------

// What the guard knows while it reads a command: the folder that cd, pushd and Set-Location moved to, the git
// variables that export set, and the branch switches made earlier in it. currentBranch asks git for a branch, and
// readFile reads a local file the command sends (null when it cannot), and parents gives a folder and the folders
// above it up to the git top level.
class State {
  constructor(currentBranch, readFile = () => null, parents = (dir) => [dir]) {
    this.currentBranch = currentBranch;
    this.readFile = readFile;
    this.parents = parents;
    this.cwd = null;
    this.previous = null;
    this.unknownFolder = null;
    this.stack = [];
    this.env = {};
    // Per location, a function that gives the branch checked out after the switches so far, and the one before.
    this.branches = new Map();
    this.previousBranches = new Map();
    // How deep the commands being read are nested in ( ), $( ) and shells.
    this.depth = 0;
  }

  clone() {
    const copy = new State(this.currentBranch);
    return Object.assign(copy, this, {
      stack: [...this.stack],
      env: { ...this.env },
      branches: new Map(this.branches),
      previousBranches: new Map(this.previousBranches),
    });
  }

  // A copy for the commands one level deeper.
  deeper() {
    if (this.depth >= MAX_DEPTH) throw new TooDeep();
    return Object.assign(this.clone(), { depth: this.depth + 1 });
  }

  cd(target) {
    const folder = knownFolder(target);
    if (target === '-') [this.cwd, this.previous] = [this.previous, this.cwd];
    else if (folder !== null) [this.cwd, this.previous] = [joinPath(this.cwd, folder), this.cwd];
    // The last folder it could not know, until a path written out from the root replaces it.
    if (folder === null) this.unknownFolder = target;
    else if (/^([/~\\]|[A-Za-z]:)/.test(folder)) this.unknownFolder = null;
  }

  // A folder the guard cannot know ($(…), $REPO) counts as the one it is in, so the session's folder at the start.
  location(dir, { gitDir, workTree }) {
    const folder = dir && knownFolder(dir);
    const known = (path) => (path && knownFolder(path)) || null;
    return { dir: folder ? joinPath(this.cwd, folder) : this.cwd, gitDir: known(gitDir), workTree: known(workTree) };
  }

  // Asks git for the branch checked out in a location, or for an earlier one (rev @{-1}).
  lookup(where, rev) {
    const { gitDir, workTree } = where;
    const options = gitDir || workTree || rev ? { gitDir, workTree, ...(rev && { rev }) } : undefined;
    return this.currentBranch(where.dir, options);
  }

  branchFor(where) {
    return (this.branches.get(JSON.stringify(where)) ?? (() => this.lookup(where)))();
  }

  // Records a switch. git switch - and @{-1} go back to the branch before; git asks for that only when a rule needs
  // the branch. An older @{-n} after a switch in the same command is unknown.
  switchTo(where, target) {
    const key = JSON.stringify(where);
    const current = this.branches.get(key) ?? (() => this.lookup(where));
    const previous = this.previousBranches.get(key) ?? (() => this.lookup(where, '@{-1}'));
    let next = () => target;
    if (target === '-' || target === '@{-1}') next = previous;
    else if (/^@\{-\d+\}$/.test(target)) next = this.branches.has(key) ? () => null : () => this.lookup(where, target);
    this.previousBranches.set(key, current);
    this.branches.set(key, next);
  }
}

const CHANGES_FOLDER = new Set(['cd', 'chdir', 'pushd', 'set-location', 'sl', 'push-location']);
const POPS_FOLDER = new Set(['popd', 'pop-location']);

// The folder that cd, pushd or Set-Location (-Path x, -LiteralPath:x) moves to.
function folderArgument(args) {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const colon = /^-(path|literalpath|lp):(.*)$/is.exec(arg);
    if (colon) return colon[2];
    if (isParam(arg, '-path', 3) || isParam(arg, '-literalpath', 3) || arg.toLowerCase() === '-lp') return args[i + 1];
    if (arg === '-' || !arg.startsWith('-')) return arg;
  }
  return undefined;
}

// Follows what a segment changes for the segments after it: the folder and the git variables.
function track(texts, state) {
  const command = commandName(texts[0]);
  if (POPS_FOLDER.has(command)) {
    if (state.stack.length > 0) state.cwd = state.stack.pop();
  } else if (CHANGES_FOLDER.has(command)) {
    if (command === 'pushd' || command === 'push-location') state.stack.push(state.cwd);
    state.cd(folderArgument(texts.slice(1)) ?? '~');
  } else if (command === 'export') {
    for (const match of texts.slice(1).map((t) => ASSIGNMENT.exec(t))) {
      if (match) state.env[match[1]] = match[2];
    }
  } else if (command === 'unset') {
    for (const key of texts.slice(1)) delete state.env[key];
  } else {
    const assignment = /^\$env:([A-Za-z_]\w*)(?:=(.*))?$/is.exec(texts[0]);
    if (assignment) state.env[assignment[1].toUpperCase()] = assignment[2] || (texts[1] === '=' ? texts[2] : '');
  }
}

const RULES = [
  ...[checkInterpreter, checkStartProcess, checkEnvironment, checkPackages, checkSecrets, checkGh, checkUploads],
  checkDeletes,
];

function checkSegment(segment, state, feed, piped) {
  if (segment.words.length > 0) track(segment.words.map((w) => w.text), state);
  const { words, env, assigned } = unwrap(segment.words);
  const bodies = [
    ...segment.heredocs.map((h) => h.body),
    ...segment.redirects.filter((r) => r.op === '<<<').map((r) => r.word.text),
  ];
  const input = piped
    ? { download: feed.download, secrets: feed.secrets, bodies: [...feed.bodies, ...bodies] }
    : { bodies };
  // A segment of redirects only, such as the $(< .env) that prints a file, has no command for the rules.
  if (words.length === 0) return redirectsSecret(segment.redirects) ? deny(READS_SECRET) : null;
  const texts = words.map((w) => w.text);
  const command = commandName(texts[0]);
  const dialect = segment.dialect ?? 'bash';
  // xargs among the wrappers that unwrap stripped: the command gets what the pipe passes as its arguments.
  const stripped = segment.words.slice(0, segment.words.length - words.length);
  const viaXargs = stripped.some((w) => commandName(w.text) === 'xargs');
  // What runs later in the pipeline reads what this one prints: a download, a heredoc that cat passes on, or the
  // names of secret files.
  feed.download ||= isDownload(texts);
  feed.secrets ||= listsSecret(command, texts);
  feed.bodies.push(...bodies);
  const ctx = { command, texts, words, env, state, input, redirects: segment.redirects, dialect, assigned, viaXargs };
  if (command === 'git') return checkGit(ctx);
  // git-credential-manager get runs as git credential-manager get.
  if (/^git-[a-z]/.test(command)) return checkGit({ ...ctx, texts: ['git', command.slice(4), ...texts.slice(1)] });
  let result = null;
  for (const rule of RULES) {
    result = merge(result, rule(ctx));
    if (result?.decision === 'deny') return result;
  }
  return result;
}

const subsOf = (segment) => [
  ...segment.words.flatMap((w) => w.subs),
  ...segment.redirects.flatMap((r) => r.word.subs),
  ...segment.heredocs.flatMap((h) => h.subs),
];

// Checks the segments in order. input is what the first one reads on stdin, for the commands in >( … ), which read
// what the command around them prints: tee >(bash) after curl runs the download.
function evaluate(segments, state, input = null) {
  let result = null;
  const feed = { download: input?.download ?? false, secrets: false, bodies: [] };
  for (const [i, segment] of segments.entries()) {
    const piped = segment.piped || (i === 0 && input !== null);
    if (!piped) {
      feed.download = false;
      feed.secrets = false;
      feed.bodies = [];
    }
    for (const sub of subsOf(segment)) {
      const output = sub.kind === 'output' ? { download: (piped && feed.download) || segmentDownloads(segment) } : null;
      result = merge(result, evaluate(sub.segments, state.deeper(), output));
      if (result?.decision === 'deny') return result;
    }
    result = merge(result, checkSegment(segment, state, feed, piped));
    if (result?.decision === 'deny') return result;
  }
  return result;
}

// ---------------------------------------------------------------------------------------------------------------
// The tool call.
// ---------------------------------------------------------------------------------------------------------------

// Asks each question of git once per call: the same folder and options give the same branch.
function onePerQuestion(lookup) {
  const answers = new Map();
  return (dir, options) => {
    const key = JSON.stringify([dir ?? null, options ?? null]);
    if (!answers.has(key)) answers.set(key, lookup(dir, options));
    return answers.get(key);
  };
}

export function checkCommand(command, currentBranch, dialect = 'bash', readFile = undefined, parents = undefined) {
  try {
    return evaluate(parse(command, dialect), new State(onePerQuestion(currentBranch), readFile, parents));
  } catch (error) {
    // Too deep to read, by the count or for the stack: deny rather than fail open.
    if (error instanceof TooDeep || error instanceof RangeError) return deny(TOO_DEEP);
    throw error;
  }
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

export function checkToolCall(input, currentBranch, readFile = undefined, parents = undefined) {
  const tool = input.tool_name;
  const toolInput = input.tool_input ?? {};
  let verdict = null;
  // Monitor runs its command in the same shell as Bash.
  if (['Bash', 'PowerShell', 'Monitor'].includes(tool) && typeof toolInput.command === 'string') {
    const dialect = tool === 'PowerShell' ? 'powershell' : 'bash';
    verdict = checkCommand(toolInput.command, currentBranch, dialect, readFile, parents);
  } else if (tool === 'Read' && isSecretPath(toolInput.file_path ?? '')) {
    verdict = deny(READS_SECRET);
  } else if (tool === 'Grep' && [toolInput.path, toolInput.glob].some((p) => p && mentionsSecret(p))) {
    verdict = deny(READS_SECRET);
  }
  return applyPermissionMode(verdict, input.permission_mode);
}

// ---------------------------------------------------------------------------------------------------------------
// The entry point: reads the call on stdin, asks git for branches, and writes the verdict.
// ---------------------------------------------------------------------------------------------------------------

// git gets this long to answer; after it, the branch counts as unknown, so a hung git does not hang the session.
const GIT_TIMEOUT_MS = 3000;

// A path as the system reads it: ~ is the home folder, and on Windows a Git Bash path (/c/…) is a Windows path.
function local(path) {
  const home = path.replace(/^~(?=$|[\\/])/, homedir());
  return process.platform === 'win32' ? home.replace(/^\/([a-zA-Z])(?=\/|$)/, '$1:') : home;
}

// The text of a file the command names, from the session's folder, or null when it cannot be read.
function readText(cwd, path) {
  try {
    return readFileSync(resolve(cwd, local(path)), 'utf8');
  } catch {
    return null;
  }
}

// A folder and the folders above it, up to the one that holds .git (the git top level) or the filesystem root.
export function parentFolders(start, isTop = (folder) => existsSync(join(folder, '.git'))) {
  const folders = [];
  for (let folder = start; ; folder = dirname(folder)) {
    folders.push(folder);
    if (isTop(folder) || dirname(folder) === folder) return folders;
  }
}

// The branch checked out in a folder, or in the repository that --git-dir names; with rev, the branch that rev
// names (@{-1} is the one checked out before).
function gitBranch(cwd, dir, { gitDir, workTree, rev } = {}) {
  try {
    const where = dir ? resolve(cwd, local(dir)) : cwd;
    const args = ['-C', where];
    if (gitDir) args.push('--git-dir', resolve(where, local(gitDir)));
    if (workTree) args.push('--work-tree', resolve(where, local(workTree)));
    args.push('rev-parse', '--abbrev-ref', rev ?? 'HEAD');
    const stdio = ['ignore', 'pipe', 'ignore'];
    return execFileSync('git', args, { encoding: 'utf8', stdio, timeout: GIT_TIMEOUT_MS, windowsHide: true }).trim();
  } catch {
    return null;
  }
}

async function main() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const input = JSON.parse(raw || '{}');
  const cwd = input.cwd ?? process.cwd();
  const verdict = checkToolCall(
    input,
    (dir, options) => gitBranch(cwd, dir, options),
    (path) => readText(cwd, path),
    (dir) => parentFolders(resolve(cwd, local(dir ?? '.'))),
  );
  if (verdict?.decision === 'deny') {
    // exitCode, not exit(): Node then ends after stderr is flushed, so the reason reaches Claude Code on a pipe.
    process.stderr.write(`agent-guards: ${verdict.reason}\n`);
    process.exitCode = 2;
    return;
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

// The same file under two names: links resolved, and on Windows without case (c:\x and C:\X are one file).
export function isSameFile(a, b, platform = process.platform) {
  const real = (path) => {
    try {
      return realpathSync(path);
    } catch {
      return resolve(path);
    }
  };
  const [x, y] = [real(a), real(b)];
  return platform === 'win32' ? x.toLowerCase() === y.toLowerCase() : x === y;
}

// Runs only when node runs this file, not when the tests import it. A path that names the file in another way
// still runs it, so the guard never stops checking without a word.
if (process.argv[1] && isSameFile(process.argv[1], fileURLToPath(import.meta.url))) {
  // Fails closed: a call that the guard could not check does not run.
  main().catch((error) => {
    process.stderr.write(
      `agent-guards: the guard failed, so it blocks the call (${error.message}). Tell the person: they can run ` +
        'the command themselves, or turn off agent-guards until the guard is fixed.\n',
    );
    process.exitCode = 2;
  });
}
