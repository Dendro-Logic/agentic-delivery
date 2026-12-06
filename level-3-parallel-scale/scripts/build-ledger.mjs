#!/usr/bin/env node
// Render the build ledger from _planning/status/units/. Nothing here is committed.
// Usage: build-ledger.mjs [--all] [--json] [--root <dir>]

import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const UNITS_DIR = '_planning/status/units';
const DEFAULT_LIMIT = 20;

export function parseUnit(name, text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!match) return { name, error: 'no frontmatter block' };

  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([a-z_]+):\s*(.*)$/.exec(line.trim());
    if (pair) fields[pair[1]] = pair[2].trim();
  }

  const missing = ['date', 'unit', 'summary'].filter((key) => !fields[key]);
  if (missing.length) return { name, error: `missing ${missing.join(', ')}` };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.date)) return { name, error: `date "${fields.date}" is not yyyy-mm-dd` };

  return { name, date: fields.date, unit: fields.unit, summary: fields.summary, body: match[2] };
}

export function readUnits(root = '.') {
  let names;
  try {
    names = readdirSync(join(root, UNITS_DIR)).filter((n) => n.endsWith('.md') && n !== 'README.md');
  } catch {
    return [];
  }
  return names
    .map((name) => parseUnit(name, readFileSync(join(root, UNITS_DIR, name), 'utf8')))
    .sort((a, b) => b.name.localeCompare(a.name));
}

function argValue(argv, flag) {
  const idx = argv.indexOf(flag);
  if (idx < 0 || argv[idx + 1] === undefined) return null;
  return argv[idx + 1];
}

function main() {
  const argv = process.argv.slice(2);
  const all = argv.includes('--all');
  const root = argValue(argv, '--root') ?? '.';
  const units = readUnits(root);
  const broken = units.filter((u) => u.error);
  const good = units.filter((u) => !u.error);
  const shown = all ? good : good.slice(0, DEFAULT_LIMIT);

  if (argv.includes('--json')) {
    console.log(JSON.stringify({ units: shown, broken }, null, 2));
    return;
  }

  if (!good.length) {
    console.log(`No unit files in ${UNITS_DIR}. Add one per shipped unit.`);
  } else {
    console.log(`# Current status - ${shown.length} of ${good.length} units, newest first\n`);
    for (const unit of shown) {
      console.log(`- **${unit.date} ${unit.unit}** - ${unit.summary}\n  (${UNITS_DIR}/${unit.name})`);
    }
    if (!all && good.length > shown.length) console.log(`\n...and ${good.length - shown.length} older. Pass --all.`);
  }

  if (broken.length) {
    console.log('\nUnreadable unit files (fix the frontmatter):');
    for (const unit of broken) console.log(`  ${unit.name}: ${unit.error}`);
    process.exitCode = 1;
  }
}

const entry = process.argv[1];
if (entry && existsSync(entry) && realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url))) main();
