import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { assembleIndex, FROZEN_MARKER, parseRow, readRows } from '../level-3-parallel-scale/scripts/build-capabilities.mjs';
import { parseUnit, readUnits } from '../level-3-parallel-scale/scripts/build-ledger.mjs';
import { checkLayout } from '../level-3-parallel-scale/scripts/check-ledger-layout.mjs';

function makeGitRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'ledger-test-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  git('init', '-b', 'main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test User');
  git('config', 'commit.gpgsign', 'false');
  mkdirSync(join(dir, '_planning/status/units'), { recursive: true });
  mkdirSync(join(dir, '_planning/capabilities/core'), { recursive: true });
  writeFileSync(
    join(dir, '_planning/PLATFORM-CAPABILITIES.md'),
    `${FROZEN_MARKER}\n# Platform Capabilities Index\n`,
  );
  writeFileSync(
    join(dir, '_planning/IMPLEMENTATION-STATUS.md'),
    '# Implementation status\n\n- **2026-11-01 init**: Bootstrapped.\n',
  );
  writeFileSync(
    join(dir, '_planning/status/units/2026-12-01-first-unit.md'),
    '---\ndate: 2026-12-01\nunit: first-unit\nsummary: First shipped unit.\n---\nBody.\n',
  );
  writeFileSync(
    join(dir, '_planning/capabilities/core/2026-12-01-first-cap.md'),
    '---\ndate: 2026-12-01\ncapability: First capability\n---\nDoes the first thing.\n',
  );
  git('add', '.');
  git('commit', '-m', 'chore: base');
  return { dir, git };
}

test('parseUnit validates required frontmatter and date format', () => {
  const ok = parseUnit('2026-12-04-foo.md', '---\ndate: 2026-12-04\nunit: foo\nsummary: Works.\n---\nDetails\n');
  assert.equal(ok.error, undefined);
  assert.equal(ok.unit, 'foo');

  const badDate = parseUnit('2026-12-04-foo.md', '---\ndate: 04/12/2026\nunit: foo\nsummary: Bad.\n---\n');
  assert.match(badDate.error, /yyyy-mm-dd/);

  const missing = parseUnit('2026-12-04-foo.md', '---\ndate: 2026-12-04\n---\n');
  assert.match(missing.error, /missing unit, summary/);
});

test('parseRow and assembleIndex render module rows cleanly', () => {
  const row = parseRow('core', '2026-12-04-export.md', '---\ndate: 2026-12-04\ncapability: CSV Export\n---\nStreams CSV.\n');
  assert.equal(row.error, undefined);
  const rendered = assembleIndex('# Index\n', [row]);
  assert.match(rendered, /## Module: core/);
  assert.match(rendered, /\*\*CSV Export\*\* \(2026-12-04\): Streams CSV\./);
});

test('checkLayout passes when a feature branch adds per-unit and per-capability files', () => {
  const { dir, git } = makeGitRepo();
  try {
    git('checkout', '-b', 'feat/second');
    writeFileSync(
      join(dir, '_planning/status/units/2026-12-04-second-unit.md'),
      '---\ndate: 2026-12-04\nunit: second-unit\nsummary: Added second unit.\n---\nEvidence.\n',
    );
    writeFileSync(
      join(dir, '_planning/capabilities/core/2026-12-04-second-cap.md'),
      '---\ndate: 2026-12-04\ncapability: Second capability\n---\nHandles second flow.\n',
    );
    git('add', '.');
    git('commit', '-m', 'feat: second');

    assert.deepEqual(checkLayout({ root: dir, base: 'main' }), []);
    assert.equal(readUnits(dir).length, 2);
    assert.equal(readRows(dir).length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('checkLayout fails when a branch appends to frozen shared index files', () => {
  const { dir, git } = makeGitRepo();
  try {
    git('checkout', '-b', 'feat/bad-append');
    writeFileSync(
      join(dir, '_planning/IMPLEMENTATION-STATUS.md'),
      '# Implementation status\n\n- **2026-11-01 init**: Bootstrapped.\n- **2026-12-04 bad**: Appended.\n',
    );
    writeFileSync(
      join(dir, '_planning/PLATFORM-CAPABILITIES.md'),
      `${FROZEN_MARKER}\n# Platform Capabilities Index\n- Added directly to frozen file\n`,
    );
    git('add', '.');
    git('commit', '-m', 'feat: bad append');

    const problems = checkLayout({ root: dir, base: 'main' });
    assert.equal(problems.length, 2);
    assert.ok(problems.some((p) => p.includes('IMPLEMENTATION-STATUS.md is frozen')));
    assert.ok(problems.some((p) => p.includes('PLATFORM-CAPABILITIES.md is frozen')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('scripts still run when reached through a symlinked or junctioned folder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ledger-link-'));
  try {
    const link = join(dir, 'scripts');
    symlinkSync(join(import.meta.dirname, '../level-3-parallel-scale/scripts'), link, 'junction');
    const { dir: repo } = makeGitRepo();
    try {
      const out = execFileSync('node', [join(link, 'build-ledger.mjs'), '--json', '--root', repo], { encoding: 'utf8' });
      assert.match(out, /first-unit/);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test('scripts can be imported from node -e with a non-file argument', () => {
  for (const name of ['build-ledger', 'build-capabilities', 'check-ledger-layout']) {
    const url = new URL(`../level-3-parallel-scale/scripts/${name}.mjs`, import.meta.url).href;
    execFileSync('node', ['-e', `await import(${JSON.stringify(url)})`, '--input-type=module', 'not-a-file'], { encoding: 'utf8' });
  }
});