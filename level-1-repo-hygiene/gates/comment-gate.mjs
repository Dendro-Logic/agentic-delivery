#!/usr/bin/env node
import { existsSync, lstatSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, isAbsolute, join, relative } from 'node:path';
import process from 'node:process';
import { argValue, git, isMain } from './paths.mjs';

export const LIMITS = { blockLines: 2, docLines: 6, ratio: 0.25, minCommentLines: 3 };

const JS = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs']);
const HASH = new Set(['.sh', '.bash', '.zsh', '.rb', '.yml', '.yaml', '.toml', '.tf', '.ps1', '.r']);
const PRAGMA =
  /^(#!|(-\*- )?coding[:=]|eslint-|@ts-(expect-error|ignore|nocheck)|prettier-ignore|biome-ignore|(istanbul|c8|v8) ignore|noqa|type:\s*ignore|pylint:|pyright:|mypy:|nosec|nolint|shellcheck |SPDX-License-Identifier|Copyright |@license|@vite-ignore|webpackChunkName)/;

const ADVICE =
  'Revise each one now. Delete the comment if the code already says it, or cut it to the one non-obvious reason, in 2 lines or fewer. ' +
  'Reasoning about the change goes in the commit message or PR description. Keep a comment as it is only if cutting it would lose a ' +
  'reason the code cannot show, and say which one and why in your reply. How to write comments: engineering-rules.md, section 4 (docs/agent-rules/ once installed).';

function loadTypeScript(from) {
  for (const base of [join(from, 'noop.js'), import.meta.url]) {
    try {
      const ts = createRequire(base)('typescript');
      // TypeScript 7 (native) drops the compiler API this gate parses with.
      if (typeof ts.createSourceFile === 'function') return ts;
    } catch (err) {
      if (!err.message.startsWith("Cannot find module 'typescript'")) throw err;
    }
  }
  return null;
}

function jsComments(file, text, ts) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const found = new Map();
  const visit = (node) => {
    for (const r of ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []) found.set(r.pos, r);
    for (const r of ts.getTrailingCommentRanges(text, node.getEnd()) ?? []) found.set(r.pos, r);
    node.getChildren(source).forEach(visit);
  };
  visit(source);
  const jsxText = [];
  const findJsx = (node) => {
    if (node.kind === ts.SyntaxKind.JsxText) jsxText.push([node.pos, node.end]);
    node.forEachChild(findJsx);
  };
  findJsx(source);
  const inJsxText = (pos) => jsxText.some(([from, to]) => pos >= from && pos < to);
  return [...found.values()]
    .filter((r) => !inJsxText(r.pos))
    .map((r) => ({ pos: r.pos, end: r.end, kind: text.startsWith('/**', r.pos) ? 'doc' : 'comment' }));
}

function pyComments(text) {
  const found = [];
  const lineEnd = (at) => {
    const newline = text.indexOf('\n', at);
    if (newline < 0) return text.length;
    return newline;
  };
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '#') {
      found.push({ pos: i, end: lineEnd(i), kind: 'comment' });
      i = lineEnd(i);
    } else if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    else if (c === '"' || c === "'") {
      const quote = text.startsWith(c.repeat(3), i) ? c.repeat(3) : c;
      let j = i + quote.length;
      while (j < text.length && !text.startsWith(quote, j) && !(quote.length === 1 && text[j] === '\n')) j += text[j] === '\\' ? 2 : 1;
      j += quote.length;
      const lineStart = text.lastIndexOf('\n', i - 1) + 1;
      const alone = /^\s*[rRbBuUfF]{0,2}$/.test(text.slice(lineStart, i)) && /^\s*(#.*)?$/.test(text.slice(j, lineEnd(j)));
      if (alone && depth === 0) found.push({ pos: i, end: j, kind: 'doc' });
      i = j - 1;
    }
  }
  return found;
}

function hashComments(text) {
  const found = [];
  let pos = 0;
  for (const line of text.split('\n')) {
    const at = line.search(/\S/);
    if (at >= 0 && line[at] === '#') found.push({ pos: pos + at, end: pos + line.length, kind: 'comment' });
    pos += line.length + 1;
  }
  return found;
}

function lineFinder(text) {
  const starts = [0];
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) starts.push(i + 1);
  return (pos) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= pos) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

function maskComments(text, comments) {
  const lineOf = lineFinder(text);
  const kindAt = new Map();
  const masked = text.split('');
  for (const c of comments) {
    for (let k = c.pos; k < c.end; k++) if (masked[k] !== '\n') masked[k] = ' ';
    const pragma = PRAGMA.test(text.slice(c.pos, c.end).replace(/^(\/\*+|\/\/+|#+)\s*/, ''));
    if (pragma) continue;
    for (let n = lineOf(c.pos); n <= lineOf(c.end - 1); n++) kindAt.set(n, c.kind);
  }
  const hasCode = masked.join('').split('\n').map((line) => line.trim() !== '');
  return { kindAt, hasCode };
}

function findRuns(file, kindAt, hasCode, judged) {
  const findings = [];
  let run = null;
  const flush = () => {
    const limit = run?.kind === 'doc' ? LIMITS.docLines : LIMITS.blockLines;
    if (run && run.end - run.start + 1 > limit) {
      const what = run.kind === 'doc' ? 'doc comment' : 'comment block';
      findings.push({ file, kind: run.kind === 'doc' ? 'doc' : 'block', start: run.start, end: run.end, message: `${what} is ${run.end - run.start + 1} lines (limit ${limit})` });
    }
    run = null;
  };
  for (let n = 1; n <= hasCode.length; n++) {
    const kind = judged(n) && !hasCode[n - 1] ? kindAt.get(n) : undefined;
    if (kind && run?.kind === kind && run.end === n - 1) run.end = n;
    else {
      flush();
      if (kind) run = { kind, start: n, end: n };
    }
  }
  flush();
  return findings;
}

function ratioFinding(file, kindAt, hasCode, judged) {
  let comments = 0;
  let code = 0;
  for (let n = 1; n <= hasCode.length; n++) {
    if (!judged(n)) continue;
    if (kindAt.get(n) === 'comment') comments++;
    if (hasCode[n - 1]) code++;
  }
  if (comments < LIMITS.minCommentLines || comments <= code * LIMITS.ratio) return [];
  return [{ file, kind: 'ratio', message: `${comments} comment lines to ${code} code lines (limit ${LIMITS.ratio * 100}%)` }];
}

function judge(file, text, comments, added) {
  const { kindAt, hasCode } = maskComments(text, comments);
  const judged = (n) => !added || added.has(n);
  return [...findRuns(file, kindAt, hasCode, judged), ...ratioFinding(file, kindAt, hasCode, judged)];
}

export function analyse(file, text, added = null, root = process.cwd()) {
  const ext = extname(file).toLowerCase();
  let comments;
  if (JS.has(ext)) {
    const ts = loadTypeScript(root);
    if (!ts) return { findings: [], skipped: `${file}: not checked, TypeScript is not installed (run npm ci in level-1-repo-hygiene/gates/)`, missingTool: true };
    comments = jsComments(file, text, ts);
  } else if (ext === '.py') comments = pyComments(text);
  else if (HASH.has(ext)) comments = hashComments(text);
  else return { findings: [], skipped: `${file}: not checked, no comment rules for ${ext || 'this file type'}` };
  return { findings: judge(file, text, comments, added), skipped: null };
}

function addRange(set, first, count) {
  for (let k = 0; k < count; k++) {
    set.add(first + k);
  }
}

function addedLines(diff) {
  const files = {};
  let current = null;
  let previous = '';
  for (const line of diff.split('\n')) {
    const header = line.startsWith('+++ ') && previous.startsWith('--- ');
    previous = line;
    if (header && line === '+++ /dev/null') current = null;
    else if (header) {
      current = new Set();
      files[line.slice(6).replace(/\t.*$/, '')] = current;
    }
    const hunk = line.match(/^@@ -\S+ \+(\d+)(?:,(\d+))?/);
    if (hunk && current) addRange(current, Number(hunk[1]), Number(hunk[2] ?? 1));
  }
  return files;
}

function changes(root, range, paths = []) {
  const files = addedLines(git(root, ['diff', '--no-color', '--no-ext-diff', '--src-prefix=a/', '--dst-prefix=b/', '-U0', ...range, '--', ...paths]));
  if (range.includes('--cached')) return files;
  for (const f of git(root, ['ls-files', '--others', '--exclude-standard', '--', ...paths]).split('\n').filter(Boolean)) {
    if (!/(^|\/)node_modules\//.test(f)) files[f] = null;
  }
  return files;
}

function editedLines(path, input) {
  const unix = (s) => s.replace(/\r\n/g, '\n');
  const pieces = [input.new_string, ...(input.edits ?? []).map((e) => e.new_string)].filter(Boolean).map(unix);
  if (input.content !== undefined || !pieces.length) return null;
  const text = unix(readFileSync(path, 'utf8'));
  const lineOf = lineFinder(text);
  const lines = new Set();
  for (const piece of pieces) {
    for (let at = text.indexOf(piece); at >= 0; at = text.indexOf(piece, at + 1)) {
      const first = lineOf(at);
      piece.split('\n').forEach((_, k) => lines.add(first + k));
    }
  }
  return lines.size ? lines : null;
}

function hookTargets(input) {
  const path = input.file_path;
  if (!path || !existsSync(path)) return { root: process.cwd(), files: {} };
  let root;
  try {
    root = git(dirname(path), ['rev-parse', '--show-toplevel']).trim();
  } catch {
    return { root: dirname(path), files: { [path]: editedLines(path, input) } };
  }
  const rel = relative(root, path).replaceAll('\\', '/');
  const tracked = git(root, ['ls-files', '--', rel]).trim() !== '';
  return { root, files: tracked ? changes(root, ['HEAD'], [rel]) : { [rel]: null } };
}

function run(root, files) {
  const results = Object.entries(files).map(([file, added]) => {
    const full = isAbsolute(file) ? file : join(root, file);
    const notRegular = lstatSync(full, { throwIfNoEntry: false }) && !statSync(full, { throwIfNoEntry: false })?.isFile();
    if (notRegular) return { findings: [], skipped: `${file}: not checked, not a regular file` };
    return analyse(file, readFileSync(full, 'utf8'), added, root);
  });
  return {
    findings: results.flatMap((r) => r.findings),
    skipped: results.map((r) => r.skipped).filter(Boolean),
    missingTool: results.filter((r) => r.missingTool).map((r) => r.skipped),
  };
}

function location(f) {
  if (f.start === undefined) return f.file;
  if (f.start === f.end) return `${f.file}:${f.start}`;
  return `${f.file}:${f.start}-${f.end}`;
}

function report({ findings }, strict = false) {
  const mode = strict ? 'strict' : 'advisory';
  const lines = findings.map((f) => `  ${location(f)}  ${f.message}`);
  return `comment-gate (${mode}): ${findings.length} finding${findings.length === 1 ? '' : 's'}\n${lines.join('\n')}\n\n${ADVICE}\n`;
}

function diffRange(argv, root, base) {
  if (base) return [git(root, ['merge-base', base, 'HEAD']).trim()];
  if (argv.includes('--staged')) return ['--cached'];
  return ['HEAD'];
}

function main(argv) {
  if (argv.includes('--hook')) {
    const payload = JSON.parse(readFileSync(0, 'utf8').replace(/^\uFEFF/, '') || '{}');
    const { root, files } = hookTargets(payload.tool_input ?? {});
    const result = run(root, files);
    const parts = [];
    if (result.findings.length) parts.push(report(result));
    if (result.missingTool.length) parts.push(`comment-gate did not check:\n${result.missingTool.join('\n')}`);
    if (parts.length) {
      process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: parts.join('\n') } }));
    }
    return 0;
  }
  const strict = argv.includes('--strict');
  const base = argv.includes('--base') ? argValue(argv, argv.indexOf('--base')) : null;
  const paths = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--base');
  let root = process.cwd();
  let files;
  if (paths.length && !base && !argv.includes('--staged')) files = Object.fromEntries(paths.map((p) => [p, null]));
  else {
    root = git(root, ['rev-parse', '--show-toplevel']).trim();
    files = changes(root, diffRange(argv, root, base), paths);
  }
  const result = run(root, files);
  if (result.findings.length) process.stdout.write(report(result, strict));
  if (result.skipped.length) process.stdout.write(`Not checked:\n${result.skipped.map((s) => `  ${s}`).join('\n')}\n`);
  if (strict && result.missingTool.length) {
    process.stderr.write('comment-gate failed under --strict: TypeScript is required to check JS/TS files. Run npm ci in the gates directory.\n');
    return 3;
  }
  return strict && result.findings.length ? 1 : 0;
}

if (isMain(process.argv[1], import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    const message = `comment-gate failed to run, nothing was checked: ${err.message}`;
    if (process.argv.includes('--hook')) {
      process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: message } }));
      process.exitCode = 0;
    } else {
      process.stderr.write(`${message}\n`);
      process.exitCode = 3;
    }
  }
}
