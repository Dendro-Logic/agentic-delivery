import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { analyse } from './comment-gate.mjs';

const gate = join(dirname(fileURLToPath(import.meta.url)), 'comment-gate.mjs');
const kinds = (file, text) => analyse(file, text).findings.map((f) => f.kind);

test('python: a closing triple quote at the start of a line does not open a docstring', () => {
  const code = Array.from({ length: 8 }, (_, i) => `v${i} = ${i}`).join('\n');
  const text = `section = f"""<p>\nbody\n"""\n${code}\nend = """x"""\n`;
  assert.deepEqual(kinds('q.py', text), []);
});

test('python: hash lines inside a string are not comments', () => {
  const text = 'banner = """\n# one\n# two\n# three\n"""\nprint(banner)\nprint(banner)\nprint(banner)\nprint(banner)\nprint(banner)\nprint(banner)\nprint(banner)\nprint(banner)\nprint(banner)\nprint(banner)\nprint(banner)\nprint(banner)\n';
  assert.deepEqual(kinds('b.py', text), []);
});

test('python: a long docstring is flagged as a doc comment', () => {
  const doc = Array.from({ length: 8 }, (_, i) => `    line ${i}`).join('\n');
  const text = `def f():\n    """Summary.\n${doc}\n    """\n    return 1\n`;
  assert.deepEqual(kinds('d.py', text), ['doc']);
});

test('python: three hash comment lines in a row are flagged as a block', () => {
  const text = '# one\n# two\n# three\nx = 1\ny = 2\nz = 3\nw = 4\nv = 5\nu = 6\nt = 7\ns = 8\nr = 9\nq = 10\np = 11\no = 12\nn = 13\n';
  assert.deepEqual(kinds('c.py', text), ['block']);
});

test('js: template literal lines starting with an asterisk are not comments', () => {
  const stars = Array.from({ length: 8 }, (_, i) => ` * item ${i}`).join('\n');
  const text = `const md = \`\n${stars}\n\`;\nexport default md;\n`;
  assert.deepEqual(kinds('t.ts', text), []);
});

test('js: template literal lines starting with two slashes are not comments', () => {
  const text = 'const urls = `\n//cdn.example.com/a.js\n//cdn.example.com/b.js\n//cdn.example.com/c.js\n`;\nexport default urls;\nexport const a = 1;\nexport const b = 2;\nexport const c = 3;\nexport const d = 4;\nexport const e = 5;\nexport const f = 6;\nexport const g = 7;\nexport const h = 8;\nexport const i = 9;\nexport const j = 10;\nexport const k = 11;\n';
  assert.deepEqual(kinds('r.js', text), []);
});

test('js: a block comment that starts after code is still a comment', () => {
  const text = 'const a = 1; /* one\n two\n three\n four */\nconst b = 2;\nconst c = 3;\nconst d = 4;\nconst e = 5;\nconst f = 6;\nconst g = 7;\nconst h = 8;\nconst i = 9;\nconst j = 10;\nconst k = 11;\nconst l = 12;\nconst m = 13;\nconst n = 14;\nconst o = 15;\nconst p = 16;\nconst q = 17;\n';
  assert.deepEqual(kinds('m.ts', text), ['block']);
});

test('js: a long JSDoc block is flagged as a doc comment', () => {
  const body = Array.from({ length: 7 }, (_, i) => ` * line ${i}`).join('\n');
  const text = `/**\n${body}\n */\nexport function f() {\n  return 1;\n}\n`;
  assert.deepEqual(kinds('j.ts', text), ['doc']);
});

test('only added lines are judged', () => {
  const text = '// one\n// two\n// three\nconst a = 1;\n';
  assert.deepEqual(analyse('a.ts', text, new Set([4])).findings, []);
});

test('comments above a quarter of the added code are flagged', () => {
  const text = '// a\nconst a = 1;\n// b\nconst b = 2;\n// c\nconst c = 3;\n';
  assert.deepEqual(kinds('ratio.ts', text), ['ratio']);
});

test('unsupported file types are reported as skipped, not passed', () => {
  const result = analyse('schema.sql', '-- one\n-- two\n-- three\n');
  assert.deepEqual(result.findings, []);
  assert.match(result.skipped, /not checked/);
});

function runHook(file, content) {
  const dir = mkdtempSync(join(tmpdir(), 'comment-gate-'));
  const path = join(dir, file);
  writeFileSync(path, content);
  const payload = JSON.stringify({ tool_name: 'Write', tool_input: { file_path: path, content } });
  return spawnSync(process.execPath, [gate, '--hook'], { input: payload, encoding: 'utf8' });
}

test('hook: findings are advisory, exit 0, and reach the model as context asking for revision', () => {
  const run = runHook('h.ts', '// one\n// two\n// three\nexport const a = 1;\n');
  assert.equal(run.status, 0);
  const out = JSON.parse(run.stdout);
  assert.equal(out.hookSpecificOutput.hookEventName, 'PostToolUse');
  assert.match(out.hookSpecificOutput.additionalContext, /Revise/);
  assert.match(out.hookSpecificOutput.additionalContext, /h\.ts:1-3/);
});

test('hook: a clean file produces no output', () => {
  const run = runHook('clean.ts', 'export const a = 1;\n');
  assert.equal(run.status, 0);
  assert.equal(run.stdout, '');
});

test('cli: warns with exit 0 by default and fails with --strict', () => {
  const dir = mkdtempSync(join(tmpdir(), 'comment-gate-cli-'));
  writeFileSync(join(dir, 'w.ts'), '// one\n// two\n// three\nexport const a = 1;\n');
  const plain = spawnSync(process.execPath, [gate, join(dir, 'w.ts')], { encoding: 'utf8' });
  assert.equal(plain.status, 0);
  assert.match(plain.stdout, /w\.ts:1-3/);
  const strict = spawnSync(process.execPath, [gate, '--strict', join(dir, 'w.ts')], { encoding: 'utf8' });
  assert.equal(strict.status, 1);
});

test('a large file is checked quickly', () => {
  const text = Array.from({ length: 20000 }, (_, i) => `export const v${i} = ${i}; // n`).join('\n');
  const started = Date.now();
  analyse('big.ts', text);
  assert.ok(Date.now() - started < 3000, `took ${Date.now() - started} ms`);
});

test('jsx: page text that starts with two slashes is not a comment', () => {
  const text = 'export const A = () => (\n  <p>\n    // one\n    // two\n    // three\n  </p>\n);\n';
  assert.deepEqual(kinds('page.tsx', text), []);
});

test('cli: a changed file with a space in its name is still checked', () => {
  const dir = mkdtempSync(join(tmpdir(), 'comment-gate-space-'));
  const git = (...args) => spawnSync('git', ['-c', 'core.hooksPath=', ...args], { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 't');
  writeFileSync(join(dir, 'my file.ts'), 'export const a = 1;\n');
  git('add', '.');
  git('commit', '-qm', 'init');
  writeFileSync(join(dir, 'my file.ts'), 'export const a = 1;\n// one\n// two\n// three\nexport const b = 2;\n');
  const run = spawnSync(process.execPath, [gate], { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /my file\.ts:2-4/);
});

test('hook: an edit outside git is found in a file with Windows line endings', () => {
  const dir = mkdtempSync(join(tmpdir(), 'comment-gate-crlf-'));
  const path = join(dir, 'w.ts');
  writeFileSync(path, 'export const a = 1;\r\n// one\r\n// two\r\n// three\r\nexport const b = 2;\r\n');
  const payload = JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: path, old_string: 'x', new_string: '// one\n// two\n// three' } });
  const run = spawnSync(process.execPath, [gate, '--hook'], { input: payload, encoding: 'utf8' });
  assert.equal(run.status, 0);
  assert.match(JSON.parse(run.stdout).hookSpecificOutput.additionalContext, /w\.ts:2-4/);
});

const CODE = Array.from({ length: 12 }, (_, i) => `c${i} = ${i}`).join('\n');
const THREE_LINE_BLOCK = `// one\n// two\n// three\n${CODE}\n`;

test('typescript missing from the project root falls back to the bundled copy', () => {
  const root = mkdtempSync(join(tmpdir(), 'comment-gate-nots-'));
  assert.deepEqual(analyse('a.ts', THREE_LINE_BLOCK, null, root).findings.map((f) => f.kind), ['block']);
});

test('a typescript install that fails to load is an error, not a silent fallback', () => {
  const root = mkdtempSync(join(tmpdir(), 'comment-gate-badts-'));
  mkdirSync(join(root, 'node_modules', 'typescript'), { recursive: true });
  writeFileSync(join(root, 'node_modules', 'typescript', 'index.js'), "throw new Error('broken install');");
  assert.throws(() => analyse('a.ts', THREE_LINE_BLOCK, null, root), /broken install/);
});

test('hook: a payload that starts with a byte order mark is still read', () => {
  const dir = mkdtempSync(join(tmpdir(), 'comment-gate-bom-'));
  const path = join(dir, 'h.ts');
  writeFileSync(path, THREE_LINE_BLOCK);
  const payload = '﻿' + JSON.stringify({ tool_name: 'Write', tool_input: { file_path: path, content: THREE_LINE_BLOCK } });
  const run = spawnSync(process.execPath, [gate, '--hook'], { input: payload, encoding: 'utf8' });
  assert.match(run.stdout, /h\.ts:1-3/);
});

function stagedRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'comment-gate-staged-'));
  const git = (...args) => spawnSync('git', ['-c', 'core.hooksPath=', ...args], { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 't');
  writeFileSync(join(dir, 'a.ts'), 'export const a = 1;\n');
  git('add', '.');
  git('commit', '-qm', 'init');
  return { dir, git };
}

const WITH_BLOCK = 'export const a = 1;\n// one\n// two\n// three\nexport const b = 2;\n';

test('cli: --staged ignores unstaged edits', () => {
  const { dir, git } = stagedRepo();
  writeFileSync(join(dir, 'a.ts'), WITH_BLOCK);
  const unstaged = spawnSync(process.execPath, [gate, '--staged'], { cwd: dir, encoding: 'utf8' });
  assert.equal(unstaged.stdout, '');
  git('add', '.');
  const staged = spawnSync(process.execPath, [gate, '--staged'], { cwd: dir, encoding: 'utf8' });
  assert.match(staged.stdout, /a\.ts:2-4/);
});

test('cli: --base compares against the merge base', () => {
  const { dir, git } = stagedRepo();
  git('checkout', '-q', '-b', 'feat');
  writeFileSync(join(dir, 'a.ts'), WITH_BLOCK);
  git('commit', '-qam', 'feat');
  const run = spawnSync(process.execPath, [gate, '--base', 'main'], { cwd: dir, encoding: 'utf8' });
  assert.match(run.stdout, /a\.ts:2-4/);
});

test('python: a comment on the last line with no newline is found', () => {
  assert.deepEqual(kinds('e.py', `${CODE}\n# one\n# two\n# three`), ['block']);
});

test('cli: --base with no value is an error, not an ignored flag', () => {
  const { dir } = stagedRepo();
  const run = spawnSync(process.execPath, [gate, '--base'], { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 3);
  assert.match(run.stderr, /--base needs a value/);
});

test('hook: says so when TypeScript is missing, so a dead hook does not look like a clean pass', () => {
  const dir = mkdtempSync(join(tmpdir(), 'comment-gate-nobundle-'));
  for (const f of ['comment-gate.mjs', 'paths.mjs']) copyFileSync(join(dirname(gate), f), join(dir, f));
  const path = join(dir, 'h.ts');
  writeFileSync(path, THREE_LINE_BLOCK);
  const payload = JSON.stringify({ tool_name: 'Write', tool_input: { file_path: path, content: THREE_LINE_BLOCK } });
  const run = spawnSync(process.execPath, [join(dir, 'comment-gate.mjs'), '--hook'], { input: payload, encoding: 'utf8' });
  assert.equal(run.status, 0);
  assert.match(run.stdout, /TypeScript is not installed/);
});

test('cli: --strict exits 3 when TypeScript is missing rather than silently passing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'comment-gate-strict-nots-'));
  for (const f of ['comment-gate.mjs', 'paths.mjs']) copyFileSync(join(dirname(gate), f), join(dir, f));
  const path = join(dir, 'h.ts');
  writeFileSync(path, THREE_LINE_BLOCK);
  const run = spawnSync(process.execPath, [join(dir, 'comment-gate.mjs'), '--strict', path], { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 3);
  assert.match(run.stderr, /TypeScript is required/);
});

test('cli: --strict labels output as strict rather than advisory', () => {
  const dir = mkdtempSync(join(tmpdir(), 'comment-gate-strict-label-'));
  const path = join(dir, 'h.py');
  writeFileSync(path, `${CODE}\n# one\n# two\n# three\n`);
  const run = spawnSync(process.execPath, [gate, '--strict', path], { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stdout, /comment-gate \(strict\):/);
});
