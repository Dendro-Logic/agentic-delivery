#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { argValue, git, isMain, isRevertable, TEST_FILE } from './paths.mjs';

const RESTORE_HINT = 'git reset --hard HEAD';

const quote = (path) => (process.platform === 'win32' ? `"${path}"` : `'${path.replaceAll("'", "'\\''")}'`);

function runTests(root, cmd, files) {
  const jobs = cmd.includes('{file}')
    ? files.map((f) => ({ label: f, command: cmd.replaceAll('{file}', quote(f)) }))
    : [{ label: 'all changed tests', command: cmd.replaceAll('{files}', files.map(quote).join(' ')) }];
  return jobs.map(({ label, command }) => {
    const out = spawnSync(command, { cwd: root, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    if (out.status === null) throw new Error(`test command did not finish (${out.error?.message ?? out.signal}): ${command}`);
    return { label, status: out.status, output: `${out.stdout ?? ''}${out.stderr ?? ''}` };
  });
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--base') opts.base = argValue(argv, i++);
    else if (argv[i] === '--cmd') opts.cmd = argValue(argv, i++);
    else if (argv[i] === '--tests') opts.only = new RegExp(argValue(argv, i++));
    else throw new Error(`unknown argument ${argv[i]}`);
  }
  if (!opts.base || !opts.cmd) throw new Error('usage: prove-red --base <ref> --cmd "<test command with {file} or {files}>" [--tests <regex>]');
  return opts;
}

function treeIsSafe(root, lock) {
  const dirty = git(root, ['status', '--porcelain', '--untracked-files=no']).trim();
  if (existsSync(lock)) {
    if (dirty) {
      process.stderr.write(
        `prove-red: an earlier run was interrupted and may have left old code in the tree. Check git status. If the changes are not yours, run ${RESTORE_HINT}. Then delete ${lock}\n`,
      );
      return false;
    }
    rmSync(lock);
  }
  if (dirty) {
    process.stderr.write('prove-red: commit or stash uncommitted changes first. It swaps files in place.\n');
    return false;
  }
  return true;
}

function changedFiles(root, mergeBase) {
  return git(root, ['diff', '--name-status', '--no-renames', mergeBase, 'HEAD'])
    .split('\n')
    .filter(Boolean)
    .map((row) => row.split('\t'))
    .map(([status, path]) => ({ status, path }));
}

function revertedRun(root, lock, { code, mergeBase, cmd, testFiles }) {
  process.stdout.write(`prove-red: reverting ${code.length} production files to ${mergeBase.slice(0, 8)}.\n`);
  writeFileSync(lock, `${new Date().toISOString()}\n`, { flag: 'wx' });
  try {
    for (const c of code) {
      if (c.status === 'A') rmSync(resolve(root, c.path), { force: true });
      else git(root, ['checkout', mergeBase, '--', c.path]);
    }
    return runTests(root, cmd, testFiles);
  } finally {
    try {
      git(root, ['reset', '--hard', '-q', 'HEAD']);
      rmSync(lock);
    } catch (err) {
      process.stderr.write(`\nprove-red: TREE LEFT REVERTED. Run: ${RESTORE_HINT}\n${err.message}\n`);
    }
  }
}

function reportResults(results) {
  const green = results.filter((r) => r.status === 0);
  for (const r of results) process.stdout.write(`  ${r.status === 0 ? 'GREEN' : 'RED  '}  ${r.label}\n`);
  if (!green.length) {
    process.stdout.write('All changed tests fail on the old code. They prove the change.\n');
    return 0;
  }
  process.stdout.write(
    '\nGREEN means the test also passes without the change, so it proves nothing about it. Strengthen or delete it, then rerun. A test that is only red because a new import is missing does not count either: check the RED output if unsure.\n',
  );
  return 1;
}

function main(argv) {
  const opts = parseArgs(argv);
  const root = git(process.cwd(), ['rev-parse', '--show-toplevel']).trim();
  const lock = resolve(git(root, ['rev-parse', '--absolute-git-dir']).trim(), 'prove-red.lock');

  if (!treeIsSafe(root, lock)) return 3;

  const mergeBase = git(root, ['merge-base', opts.base, 'HEAD']).trim();
  const changed = changedFiles(root, mergeBase);
  const tests = changed.filter((c) => c.status !== 'D' && TEST_FILE.test(c.path) && (!opts.only || opts.only.test(c.path)));
  const code = changed.filter((c) => isRevertable(c.path));
  if (!tests.length) {
    process.stderr.write('prove-red: no new or changed tests since the base. Nothing proves the change.\n');
    return 1;
  }
  if (!code.length) {
    process.stdout.write('prove-red: no revertable production code changed, nothing to revert.\n');
    return 0;
  }
  const untracked = new Set(git(root, ['ls-files', '--others', '--exclude-standard']).split('\n'));
  const clash = code.filter((c) => c.status === 'D' && untracked.has(c.path));
  if (clash.length) {
    process.stderr.write(`prove-red: untracked files would be overwritten: ${clash.map((c) => c.path).join(', ')}\n`);
    return 3;
  }
  const testFiles = tests.map((t) => t.path);

  const before = runTests(root, opts.cmd, testFiles).filter((r) => r.status !== 0);
  if (before.length) {
    process.stderr.write(
      `prove-red: tests are not green on the new code, fix them first:\n${before.map((r) => `  ${r.label}\n${r.output.slice(-1500)}`).join('\n')}\n`,
    );
    return 3;
  }

  return reportResults(revertedRun(root, lock, { code, mergeBase, cmd: opts.cmd, testFiles }));
}

if (isMain(process.argv[1], import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`prove-red failed to run, nothing was checked: ${err.message}\n`);
    process.exitCode = 3;
  }
}
