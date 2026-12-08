#!/usr/bin/env node
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { argValue, git, isMain, isProduction, isTest } from './paths.mjs';

const USAGE = `usage: diff-budget [--base <ref> | --staged] [--enforce --max <lines>] [--exclude <regex>]...

Advisory by default: it reports the size and always exits 0, with no threshold.
--enforce makes it exit 1 over --max <lines>, for a repo whose own contribution rules set a limit. The two go together.`;

const SIZE = 'A change is the size its solution requires, and no more.';

const GATES =
  'Lean output comes from these gates, which must have run and passed on this change: local checks (typecheck, build), tests seen failing ' +
  'first (prove-red), dead-code checks, the comment gate, and the independent review. A gate that did not run is a blocker, never a pass.';

function changedLines(root, { base, staged }) {
  let range = ['HEAD'];
  if (base) range = [git(root, ['merge-base', base, 'HEAD']).trim()];
  else if (staged) range = ['--cached'];
  const counts = {};
  for (const row of git(root, ['diff', '--numstat', '--no-renames', ...range]).split('\n').filter(Boolean)) {
    const [added, deleted, path] = row.split('\t');
    if (added !== '-') counts[path] = Number(added) + Number(deleted);
  }
  if (!staged) {
    for (const path of git(root, ['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean)) {
      if (/(^|\/)node_modules\//.test(path) || !statSync(resolve(root, path), { throwIfNoEntry: false })?.isFile()) continue;
      const text = readFileSync(resolve(root, path), 'utf8');
      if (text.includes('\0')) continue;
      let count = 0;
      if (text) count = text.split('\n').length;
      if (text.endsWith('\n')) count -= 1;
      counts[path] = count;
    }
  }
  return counts;
}

export function budget(counts, { max = Infinity, exclude = [] } = {}) {
  const all = Object.entries(counts);
  const files = all.filter(([path]) => isProduction(path) && !exclude.some((re) => re.test(path))).sort((a, b) => b[1] - a[1]);
  const sum = (rows) => rows.reduce((n, [, lines]) => n + lines, 0);
  const total = sum(files);
  const tests = sum(all.filter(([path]) => isTest(path)));
  return { total, tests, excluded: sum(all) - total, files, over: total > max };
}

function ratio(total, tests) {
  if (!tests) return 'n/a, no test lines changed';
  if (!total) return 'n/a, no production lines changed';
  return `1 : ${(tests / total).toFixed(1)}`;
}

function main(argv) {
  const opts = { exclude: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--base') opts.base = argValue(argv, i++);
    else if (a === '--staged') opts.staged = true;
    else if (a === '--max') opts.max = Number(argValue(argv, i++));
    else if (a === '--enforce') opts.enforce = true;
    else if (a === '--exclude') opts.exclude.push(new RegExp(argValue(argv, i++)));
    else if (a === '--help') {
      process.stdout.write(`${USAGE}\n`);
      return 0;
    } else throw new Error(`unknown argument ${a}. ${USAGE}`);
  }
  if (Boolean(opts.enforce) !== (opts.max !== undefined)) throw new Error('--enforce and --max go together');
  if (opts.enforce && (!Number.isInteger(opts.max) || opts.max < 1)) throw new Error('--max must be a positive whole number');
  const root = git(process.cwd(), ['rev-parse', '--show-toplevel']).trim();
  const { total, tests, excluded, files, over } = budget(changedLines(root, opts), opts);
  const top = files.slice(0, 8).map(([path, n]) => `  ${String(n).padStart(6)}  ${path}`);
  const mode = opts.enforce ? ` (enforced limit ${opts.max})` : '';
  process.stdout.write(
    `diff-budget: ${total} production lines changed${mode}, ${excluded} excluded as tests, docs, generated files or --exclude matches\n` +
      `${tests} test lines changed, production to test ratio ${ratio(total, tests)}\n${top.join('\n')}\n${SIZE}${opts.enforce ? '' : ' Nothing acts on this total.'}\n${GATES}\n`,
  );
  if (!over) return 0;
  process.stdout.write(
    "\nOver the limit this repo's contribution rules set. Do not raise the limit to pass. Tests, fixtures, docs and lockfiles are already excluded. Use --exclude only for generated code.\n",
  );
  return 1;
}

if (isMain(process.argv[1], import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`diff-budget failed to run, nothing was checked: ${err.message}\n`);
    process.exitCode = 3;
  }
}
