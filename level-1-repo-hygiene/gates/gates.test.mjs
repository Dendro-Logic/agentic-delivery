import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { argValue, git, isMain, isProduction, isTest } from './paths.mjs';

const here = dirname(fileURLToPath(import.meta.url));

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'gate-'));
  const git = (...args) => execFileSync('git', ['-c', 'core.hooksPath=', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 't');
  const write = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  const commit = (msg) => {
    git('add', '-A');
    git('commit', '-q', '-m', msg);
  };
  return { dir, git, write, commit };
}

const run = (script, args, cwd) => spawnSync('node', [join(here, script), ...args], { cwd, encoding: 'utf8' });
const lines = (n) => Array.from({ length: n }, (_, i) => `export const v${i} = ${i};`).join('\n') + '\n';

test('paths: tests, fixtures and docs are not production', () => {
  for (const p of ['src/a.test.ts', 'tests/test_x.py', 'e2e/flow.spec.ts', 'src/fixtures/a.json', 'pkg/x_test.go'])
    assert.ok(isTest(p) && !isProduction(p), p);
  for (const p of ['README.md', 'package-lock.json', 'src/database.types.ts']) assert.ok(!isProduction(p), p);
  for (const p of ['src/app.ts', 'api/handler.py', 'supabase/migrations/1.sql']) assert.ok(isProduction(p), p);
});

test('diff-budget passes a small change and ignores tests', () => {
  const r = repo();
  r.write('a.ts', 'x\n');
  r.commit('base');
  r.git('checkout', '-q', '-b', 'feat');
  r.write('src/b.ts', lines(50));
  r.write('src/b.test.ts', lines(400));
  r.commit('feat');
  const out = run('diff-budget.mjs', ['--base', 'main'], r.dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, /50 production lines/);
  assert.match(out.stdout, /Nothing acts on this total/);
});

test('diff-budget counts untracked files and deletions, and --enforce fails over --max', () => {
  const r = repo();
  r.write('src/old.ts', lines(200));
  r.commit('base');
  r.write('src/old.ts', lines(100));
  r.write('src/new.py', lines(250));
  const out = run('diff-budget.mjs', ['--enforce', '--max', '300'], r.dir);
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout, /350 production lines changed \(enforced limit 300\)/);
  assert.match(out.stdout, /src\/new\.py/);
  assert.match(out.stdout, /Over the limit this repo's contribution rules set\. Do not raise the limit to pass\./);
  assert.doesNotMatch(out.stdout, /slice|split|Nothing acts on this total/i);
});

function sized(n, args = []) {
  const r = repo();
  r.write('a.ts', 'x\n');
  r.commit('base');
  r.write('src/big.ts', lines(n));
  return run('diff-budget.mjs', args, r.dir);
}

test('diff-budget is advisory and names no size threshold', () => {
  for (const n of [150, 2001, 5000]) {
    const out = sized(n);
    assert.equal(out.status, 0, out.stdout + out.stderr);
    assert.match(out.stdout, new RegExp(`${n} production lines changed, `));
    assert.match(out.stdout, /A change is the size its solution requires, and no more\. Nothing acts on this total\./);
    assert.doesNotMatch(out.stdout, /rough point|two slices|split|Over budget|2,?000 production|remaining|left|used|%/i);
  }
});

test('diff-budget --enforce needs an explicit --max', () => {
  const bare = sized(10, ['--enforce']);
  assert.equal(bare.status, 3, bare.stdout + bare.stderr);
  assert.match(bare.stderr, /--enforce and --max go together/);
  assert.equal(sized(20, ['--max', '10']).status, 3);
  assert.equal(sized(2001, ['--enforce', '--max', '2001']).status, 0);
  const over = sized(2001, ['--enforce', '--max', '2000']);
  assert.equal(over.status, 1, over.stdout + over.stderr);
  assert.match(over.stdout, /enforced limit 2000/);
});

test('diff-budget prints the gates that keep the change lean', () => {
  assert.match(sized(10).stdout, /Lean output comes from these gates, which must have run and passed on this change: .*dead-code checks, the comment gate.*A gate that did not run is a blocker, never a pass\./);
});

test('diff-budget reports test lines and the production to test ratio', () => {
  const r = repo();
  r.write('a.ts', 'x\n');
  r.commit('base');
  r.write('src/b.ts', lines(50));
  const bare = run('diff-budget.mjs', [], r.dir);
  assert.match(bare.stdout, /0 test lines changed, production to test ratio n\/a, no test lines changed/);
  assert.doesNotMatch(bare.stdout, /NaN|Infinity/);
  r.write('src/b.test.ts', lines(100));
  assert.match(run('diff-budget.mjs', [], r.dir).stdout, /100 test lines changed, production to test ratio 1 : 2\.0/);
});

test('diff-budget --help explains advisory and --enforce', () => {
  const out = run('diff-budget.mjs', ['--help'], tmpdir());
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, /Advisory by default/);
  assert.match(out.stdout, /--enforce makes it exit 1 over --max <lines>/);
  assert.doesNotMatch(out.stdout, /2000|split point/);
  assert.match(out.stdout, /\[--enforce --max <lines>\]/);
});

test('diff-budget honours --exclude', () => {
  const r = repo();
  r.write('a.ts', 'x\n');
  r.commit('base');
  r.write('src/gen/client.ts', lines(500));
  r.write('src/b.ts', lines(20));
  assert.equal(run('diff-budget.mjs', ['--enforce', '--max', '100'], r.dir).status, 1);
  assert.equal(run('diff-budget.mjs', ['--enforce', '--max', '100', '--exclude', '^src/gen/'], r.dir).status, 0);
});

function provable(implementation) {
  const r = repo();
  r.write('src/sum.mjs', 'export const sum = (a, b) => a - b;\n');
  r.write('package.json', '{"type":"module"}\n');
  r.commit('base');
  r.git('checkout', '-q', '-b', 'feat');
  r.write('src/sum.mjs', implementation);
  r.write(
    'tests/sum.test.mjs',
    "import { sum } from '../src/sum.mjs';\nif (sum(2, 2) !== 4) process.exit(1);\n",
  );
  r.write('tests/shape.test.mjs', "import { sum } from '../src/sum.mjs';\nif (typeof sum !== 'function') process.exit(1);\n");
  r.write('src/extra.mjs', 'export const extra = 1;\n');
  r.commit('feat');
  return r;
}

test('prove-red reports tests that fail on the old code and those that do not', () => {
  const r = provable('export const sum = (a, b) => a + b;\n');
  const out = run('prove-red.mjs', ['--base', 'main', '--cmd', 'node {file}'], r.dir);
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout, /RED\s+tests\/sum\.test\.mjs/);
  assert.match(out.stdout, /GREEN\s+tests\/shape\.test\.mjs/);
  assert.equal(r.git('status', '--porcelain'), '');
  assert.match(readFileSync(join(r.dir, 'src/sum.mjs'), 'utf8'), /a \+ b/);
  assert.ok(existsSync(join(r.dir, 'src/extra.mjs')));
});

test('prove-red --tests limits which changed tests run', () => {
  const r = provable('export const sum = (a, b) => a + b;\n');
  const out = run('prove-red.mjs', ['--base', 'main', '--cmd', 'node {file}', '--tests', 'sum\\.test'], r.dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.doesNotMatch(out.stdout, /shape/);
});

test('prove-red passes when every test fails on the old code', () => {
  const r = provable('export const sum = (a, b) => a + b;\n');
  rmSync(join(r.dir, 'tests/shape.test.mjs'));
  r.commit('drop weak test');
  const out = run('prove-red.mjs', ['--base', 'main', '--cmd', 'node {file}'], r.dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.equal(r.git('status', '--porcelain'), '');
});

test('prove-red refuses when the tests are not green on the new code', () => {
  const r = provable('export const sum = (a, b) => 0;\n');
  const out = run('prove-red.mjs', ['--base', 'main', '--cmd', 'node {file}'], r.dir);
  assert.equal(out.status, 3, out.stdout + out.stderr);
  assert.match(out.stderr, /not green on the new code/);
});

test('prove-red handles deleted production files and paths with spaces', () => {
  const r = repo();
  r.write('package.json', '{"type":"module"}\n');
  r.write('src/old helper.mjs', 'export const legacy = true;\n');
  r.write('src/flag.mjs', 'export const on = false;\n');
  r.commit('base');
  r.git('checkout', '-q', '-b', 'feat');
  r.git('rm', '-q', 'src/old helper.mjs');
  r.write('src/flag.mjs', 'export const on = true;\n');
  r.write('src/my flag.test.mjs', "import { on } from './flag.mjs';\nif (!on) process.exit(1);\n");
  r.commit('feat');
  const out = run('prove-red.mjs', ['--base', 'main', '--cmd', 'node {file}'], r.dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.equal(r.git('status', '--porcelain'), '');
  assert.ok(!existsSync(join(r.dir, 'src/old helper.mjs')));
});

test('prove-red stops on a lock from an interrupted run if the tree is dirty', () => {
  const r = provable('export const sum = (a, b) => a + b;\n');
  r.write('src/sum.mjs', '// my edit\n');
  writeFileSync(join(r.dir, '.git', 'prove-red.lock'), 'x\n');
  const out = run('prove-red.mjs', ['--base', 'main', '--cmd', 'node {file}'], r.dir);
  assert.equal(out.status, 3, out.stdout + out.stderr);
  assert.match(out.stderr, /interrupted/);
  assert.match(readFileSync(join(r.dir, 'src/sum.mjs'), 'utf8'), /my edit/);
  assert.ok(existsSync(join(r.dir, '.git', 'prove-red.lock')));
});

test('prove-red clears a stale lock when the tree is clean', () => {
  const r = provable('export const sum = (a, b) => a + b;\n');
  writeFileSync(join(r.dir, '.git', 'prove-red.lock'), 'x\n');
  const out = run('prove-red.mjs', ['--base', 'main', '--cmd', 'node {file}', '--tests', 'sum\\.test'], r.dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.ok(!existsSync(join(r.dir, '.git', 'prove-red.lock')));
});

test('both gates fail closed on bad arguments', () => {
  const r = repo();
  r.write('a.ts', 'x\n');
  r.commit('base');
  for (const max of ['abc', '0']) {
    const bad = run('diff-budget.mjs', ['--enforce', '--max', max], r.dir);
    assert.equal(bad.status, 3);
    assert.match(bad.stderr, /diff-budget failed to run, nothing was checked: --max must be a positive whole number/);
  }
  assert.equal(run('diff-budget.mjs', ['--max'], r.dir).status, 3);
  assert.equal(run('diff-budget.mjs', ['--bogus'], r.dir).status, 3);
  assert.equal(run('prove-red.mjs', ['--base', 'main'], r.dir).status, 3);
});

test('diff-budget skips untracked directories and reports excluded lines', () => {
  const r = repo();
  r.write('a.ts', 'x\n');
  r.commit('base');
  const nested = join(r.dir, 'vendor', 'inner');
  mkdirSync(nested, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: nested });
  r.write('src/a.test.ts', lines(40));
  const out = run('diff-budget.mjs', [], r.dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, /40 excluded/);
});

test('paths: docs folders below the root and spec folders still count as production', () => {
  for (const p of ['apps/docs/src/page.tsx', 'api/spec/openapi.ts']) assert.ok(isProduction(p), p);
  for (const p of ['docs/guide.md', 'docs/diagram.ts', 'tests/conftest.py', 'src/__mocks__/api.ts'])
    assert.ok(!isProduction(p), p);
});

test('prove-red refuses a dirty working tree', () => {
  const r = provable('export const sum = (a, b) => a + b;\n');
  r.write('src/sum.mjs', '// edited\n');
  const out = run('prove-red.mjs', ['--base', 'main', '--cmd', 'node {file}'], r.dir);
  assert.equal(out.status, 3);
  assert.match(out.stderr, /uncommitted/);
});

test('paths: isMain is false for another file and throws for a missing one', () => {
  const url = import.meta.url;
  assert.equal(isMain(join(here, 'paths.mjs'), url), false);
  assert.equal(isMain(fileURLToPath(url), url), true);
  assert.throws(() => isMain(join(here, 'no-such-file.mjs'), url), { code: 'ENOENT' });
});

test('prove-red says when only non-revertable code changed', () => {
  const r = repo();
  r.write('package.json', '{"type":"module"}\n');
  r.commit('base');
  r.git('checkout', '-q', '-b', 'feat');
  r.write('package.json', '{"type":"module","name":"x"}\n');
  r.write('a.test.mjs', 'process.exit(0);\n');
  r.commit('feat');
  const out = run('prove-red.mjs', ['--base', 'main', '--cmd', 'node {file}'], r.dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, /no revertable production code changed/);
});

test('prove-red does not overwrite a lock created after its check', () => {
  const r = provable('export const sum = (a, b) => a + b;\n');
  const lock = join(r.dir, '.git', 'prove-red.lock');
  const makeLock = `node -e "require('fs').writeFileSync('.git/prove-red.lock', 'other run')"`;
  const out = run('prove-red.mjs', ['--base', 'main', '--cmd', `${makeLock} && node {file}`, '--tests', 'sum\\.test'], r.dir);
  assert.equal(out.status, 3, out.stdout + out.stderr);
  assert.match(out.stderr, /EEXIST/);
  assert.equal(readFileSync(lock, 'utf8'), 'other run');
});

test('diff-budget says excluded lines include --exclude and generated files', () => {
  const r = repo();
  r.write('a.ts', 'x\n');
  r.commit('base');
  r.write('src/a.test.ts', lines(5));
  const out = run('diff-budget.mjs', [], r.dir);
  assert.match(out.stdout, /excluded as tests, docs, generated files or --exclude matches/);
});

test('paths: git runs in a directory and argValue reads the next argument', () => {
  const r = repo();
  assert.equal(git(r.dir, ['rev-parse', '--is-inside-work-tree']).trim(), 'true');
  assert.equal(argValue(['--max', '5'], 0), '5');
  assert.throws(() => argValue(['--max'], 0), /--max needs a value/);
});

test('comment-gate skips an untracked nested repository instead of failing', () => {
  const r = repo();
  r.write('a.ts', 'x\n');
  r.commit('base');
  r.write('vendor/lib/a.ts', 'y\n');
  execFileSync('git', ['init', '-q'], { cwd: join(r.dir, 'vendor/lib') });
  const out = run('comment-gate.mjs', ['--strict'], r.dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, /vendor\/lib\/: not checked, not a regular file/);
});

test('comment-gate --strict still fails on a file that does not exist', () => {
  const r = repo();
  const out = run('comment-gate.mjs', ['--strict', 'no-such-file.ts'], r.dir);
  assert.equal(out.status, 3, out.stdout + out.stderr);
});

test('diff-budget skips a dangling untracked symlink instead of failing', (t) => {
  const r = repo();
  r.write('a.ts', 'x\n');
  r.commit('base');
  try {
    symlinkSync(join(r.dir, 'missing.ts'), join(r.dir, 'link.ts'));
  } catch {
    t.skip('symlinks need extra rights on this machine');
    return;
  }
  const out = run('diff-budget.mjs', [], r.dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
});

test('paths: Cursor rule files are docs, not production', () => {
  assert.ok(!isProduction('.cursor/rules/engineering-rules.mdc'));
});

test('both gates ignore untracked node_modules even when git does not', () => {
  const r = repo();
  r.write('a.ts', 'x\n');
  r.commit('base');
  r.write('scripts/agent-gates/node_modules/pkg/index.js', `${'// noisy\n'.repeat(5)}${lines(400)}`);
  r.write('scripts/agent-gates/node_modules/pkg/tests/a.test.js', lines(400));
  const budget = run('diff-budget.mjs', [], r.dir);
  assert.match(budget.stdout, /diff-budget: 0 production lines/, budget.stdout + budget.stderr);
  assert.match(budget.stdout, /\n0 test lines changed/);
  const comments = run('comment-gate.mjs', ['--strict'], r.dir);
  assert.equal(comments.status, 0, comments.stdout + comments.stderr);
});

test('diff-budget still counts a tracked change to vendored node_modules code', () => {
  const r = repo();
  r.write('node_modules/vendored/index.js', lines(10));
  r.commit('base');
  r.write('node_modules/vendored/index.js', lines(30));
  assert.match(run('diff-budget.mjs', [], r.dir).stdout, /diff-budget: 20 production lines/);
});

