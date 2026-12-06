#!/usr/bin/env node
// Assemble the capabilities index from frozen PLATFORM-CAPABILITIES.md plus one row file per capability.
// Usage: build-capabilities.mjs [--root <dir>] [--json]

import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FROZEN = '_planning/PLATFORM-CAPABILITIES.md';
export const ROWS_DIR = '_planning/capabilities';
export const FROZEN_MARKER = '<!-- capabilities-index: frozen, add new rows under _planning/capabilities/<module>/ -->';

const DEFAULT_MODULES = ['core', 'api', 'ui', 'platform', 'known-open', 'not-doing'];

export function loadModules(root = '.') {
  const cfgPath = join(root, ROWS_DIR, 'modules.json');
  if (existsSync(cfgPath)) {
    const parsed = JSON.parse(readFileSync(cfgPath, 'utf8'));
    if (Array.isArray(parsed) && parsed.length) return parsed;
  }
  return DEFAULT_MODULES;
}

export function parseRow(module, name, text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!match) return { module, name, error: 'no frontmatter block' };

  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = /^([a-z_]+):\s*(.*)$/.exec(line.trim());
    if (pair) fields[pair[1]] = pair[2].trim();
  }

  const missing = ['date', 'capability'].filter((key) => !fields[key]);
  if (missing.length) return { module, name, error: `missing ${missing.join(', ')}` };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.date)) return { module, name, error: `date "${fields.date}" is not yyyy-mm-dd` };

  const body = match[2].replace(/\r\n/g, '\n');
  if (!body.trim()) return { module, name, error: 'no row text after frontmatter' };
  return { module, name, date: fields.date, capability: fields.capability, text: body };
}

const isRowName = (name) => name.endsWith('.md') && name !== 'README.md';

export function readRows(root = '.') {
  const dir = join(root, ROWS_DIR);
  if (!existsSync(dir)) return [];
  const allowed = loadModules(root);
  const rows = [];
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry);
    if (!statSync(full).isDirectory()) {
      if (isRowName(entry)) rows.push({ module: null, name: entry, error: 'put it inside a module directory' });
      continue;
    }
    for (const name of readdirSync(full).sort()) {
      if (statSync(join(full, name)).isDirectory()) {
        rows.push({ module: entry, name, error: 'nested folder inside module directory: move files up' });
        continue;
      }
      if (!isRowName(name)) continue;
      if (!allowed.includes(entry)) {
        rows.push({ module: entry, name, error: `unknown module "${entry}" (allowed: ${allowed.join(', ')})` });
      } else {
        rows.push(parseRow(entry, name, readFileSync(join(full, name), 'utf8')));
      }
    }
  }
  return rows;
}

export const rowPath = (row) => (row.module ? `${ROWS_DIR}/${row.module}/${row.name}` : `${ROWS_DIR}/${row.name}`);

function renderRow(row) {
  const lines = row.text.trim().split('\n');
  const rest = lines.slice(1).map((line) => (line ? `  ${line}` : ''));
  return [`- **${row.capability}** (${row.date}): ${lines[0]}`, ...rest, `  (${rowPath(row)})`].join('\n');
}

export function assembleIndex(frozenText, rows, modules = DEFAULT_MODULES) {
  const byModule = new Map();
  for (const row of rows.filter((r) => !r.error).sort((a, b) => a.name.localeCompare(b.name))) {
    byModule.set(row.module, (byModule.get(row.module) ?? []).concat(row));
  }
  const out = frozenText.trimEnd() ? [frozenText.trimEnd()] : ['# Platform Capabilities Index'];
  for (const mod of modules) {
    const pending = byModule.get(mod);
    if (!pending) continue;
    out.push('', `## Module: ${mod}`, '', ...pending.map(renderRow));
    byModule.delete(mod);
  }
  return `${out.join('\n')}\n`;
}

function main() {
  const argv = process.argv.slice(2);
  const rootIdx = argv.indexOf('--root');
  const root = rootIdx >= 0 && argv[rootIdx + 1] ? argv[rootIdx + 1] : '.';
  const asJson = argv.includes('--json');
  const frozenPath = join(root, FROZEN);
  const frozenText = existsSync(frozenPath) ? readFileSync(frozenPath, 'utf8') : '';
  const rows = readRows(root);
  const broken = rows.filter((r) => r.error);
  if (asJson) {
    console.log(JSON.stringify({ rows: rows.filter((r) => !r.error), broken }, null, 2));
    if (broken.length) process.exitCode = 1;
    return;
  }
  process.stdout.write(assembleIndex(frozenText, rows, loadModules(root)));
  if (broken.length) {
    for (const row of broken) console.error(`${rowPath(row)}: ${row.error}`);
    process.exitCode = 1;
  }
}

const entry = process.argv[1];
if (entry && existsSync(entry) && realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url))) main();
