#!/usr/bin/env node
// Unit and capability row files need valid frontmatter and <yyyy-mm-dd>-<slug>.md names.
// Against a base ref, a branch must not append entries to the frozen shared index files.

import { execFileSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FROZEN as CAPABILITIES, FROZEN_MARKER, readRows, rowPath, ROWS_DIR } from './build-capabilities.mjs';
import { readUnits, UNITS_DIR } from './build-ledger.mjs';

export const INDEX = '_planning/IMPLEMENTATION-STATUS.md';
const HISTORY = /^_planning\/status\/(ledger-\d+|\d{4}-\d{2})\.md$/;
const ENTRY = /^\+\s*-\s+\*\*\d{4}-\d{2}-\d{2}/;

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function addedLinesByFile(cwd, base) {
  if (!base) return null;
  let diff;
  try {
    diff = git(cwd, ['diff', '-U0', `${base}...HEAD`, '--', INDEX, '_planning/status', CAPABILITIES]);
  } catch (error) {
    throw new Error(`cannot diff against ${base}: ${error.message.split('\n')[0]}`);
  }
  const byFile = new Map();
  let current = null;
  let inHunk = false;
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) inHunk = false;
    else if (line.startsWith('@@')) inHunk = true;
    else if (!inHunk) {
      const header = /^(?:\+\+\+ b|--- a)\/(.+)$/.exec(line);
      if (header) current = header[1];
    } else if (current && /^[+-]/.test(line)) {
      byFile.set(current, (byFile.get(current) ?? []).concat(line));
    }
  }
  return { base, byFile };
}

function capabilitiesFrozenAt(cwd, base) {
  try {
    return git(cwd, ['show', `${base}:${CAPABILITIES}`]).includes(FROZEN_MARKER);
  } catch {
    return false;
  }
}

export function checkLayout({ root = '.', base = null } = {}) {
  const problems = [];
  const advice =
    `Add ONE new file at ${UNITS_DIR}/<yyyy-mm-dd>-<slug>.md instead so parallel branches never merge-conflict.`;

  for (const unit of readUnits(root)) {
    if (unit.error) problems.push(`${UNITS_DIR}/${unit.name}: ${unit.error}`);
    else if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/.test(unit.name)) {
      problems.push(`${UNITS_DIR}/${unit.name}: name it <yyyy-mm-dd>-<slug>.md`);
    } else if (!unit.name.startsWith(unit.date)) {
      problems.push(`${UNITS_DIR}/${unit.name}: filename date does not match frontmatter date ${unit.date}`);
    }
  }

  for (const row of readRows(root)) {
    if (row.error) problems.push(`${rowPath(row)}: ${row.error}`);
    else if (!/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/.test(row.name)) {
      problems.push(`${rowPath(row)}: name it <yyyy-mm-dd>-<slug>.md`);
    } else if (!row.name.startsWith(row.date)) {
      problems.push(`${rowPath(row)}: filename date does not match frontmatter date ${row.date}`);
    }
  }

  const changed = addedLinesByFile(root, base);
  if (changed) {
    for (const [file, all] of changed.byFile) {
      const lines = all.filter((l) => l.startsWith('+'));
      if (file === CAPABILITIES && capabilitiesFrozenAt(root, changed.base)) {
        problems.push(
          `${CAPABILITIES} is frozen: add a new file under ${ROWS_DIR}/<module>/<yyyy-mm-dd>-<slug>.md instead.`,
        );
      } else if (file === INDEX && lines.some((l) => ENTRY.test(l))) {
        problems.push(`${INDEX} is frozen: this adds a status entry to it. ${advice}`);
      } else if (HISTORY.test(file) && lines.length) {
        problems.push(`${file} is frozen history: this adds ${lines.length} line(s) to it. ${advice}`);
      }
    }
  }

  return problems;
}

function main() {
  const argv = process.argv.slice(2);
  const rootIdx = argv.indexOf('--root');
  const root = rootIdx >= 0 && argv[rootIdx + 1] ? argv[rootIdx + 1] : '.';
  const baseIdx = argv.indexOf('--base');
  const base =
    baseIdx >= 0 && argv[baseIdx + 1]
      ? argv[baseIdx + 1]
      : process.env.GITHUB_BASE_REF
        ? `origin/${process.env.GITHUB_BASE_REF}`
        : null;

  const problems = checkLayout({ root, base });
  if (problems.length) {
    console.error(`check-ledger-layout: ${problems.length} problem(s)`);
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  console.log(`check-ledger-layout: ok${base ? ` (checked against ${base})` : ''}`);
}

const entry = process.argv[1];
if (entry && existsSync(entry) && realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url))) main();
