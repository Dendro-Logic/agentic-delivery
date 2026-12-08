# Level 1: Repo hygiene and deterministic gates

Adopt this layer in an hour on any repository, with any coding harness (Claude Code, Cursor, Codex, Copilot, OpenCode).

## What is here

- `rules/engineering-rules.md` - always-on rules for Claude Code or generic Markdown harnesses.
- `rules/engineering-rules.mdc` - the exact same rules with Cursor `alwaysApply: true` frontmatter (verified in CI to stay identical to `.md`).
- `rules/write-it-boring.md` - concrete bad-vs-good code pairs that stop agents inventing abstractions, flag parameters, or defensive catch-and-continue blocks.
- `gates/comment-gate.mjs` - parser-backed check (TypeScript compiler API for JS/TS, string-aware scanner for Python, `#` scanner for shell/YAML) that flags verbose narration comments added in a diff. Advisory (exit `0`) by default. Pass `--strict` to exit `1` on findings (and `3` if TypeScript is missing on JS/TS files), `--staged` for pre-commit checks, or `--hook` for a Claude Code `PostToolUse` hook.
- `gates/diff-budget.mjs` - reports production lines changed vs test lines changed, excluding docs, lockfiles and generated files. Advisory by default. Pass `--enforce --max <lines>` only if your repo's contribution rules set a limit.
- `gates/prove-red.mjs` - temporarily reverts production edits to the merge base and runs changed tests to prove they actually fail without the change.
- `templates/` - starter `CLAUDE.md`, `AGENTS.md`, `team-scope.schema.json`, and drop-in GitHub Actions workflow (`agentic-gates.yml`).

## Adopt Level 1 in one command

From a clone of this repository:

```bash
python install.py init --repo /path/to/your-repo --level 1 --with-ci
cd /path/to/your-repo/scripts/agent-gates
npm ci --no-audit --no-fund
```

`install.py init` never overwrites existing files (pass `--dry-run` first to preview). It copies the rules (`docs/agent-rules/` and `.cursor/rules/`), starter `CLAUDE.md` and `AGENTS.md`, the three Node gates (`scripts/agent-gates/`), and `.github/workflows/agentic-gates.yml`.

Then run the three gates locally whenever you prepare a pull request:

```bash
node scripts/agent-gates/comment-gate.mjs --base origin/main --strict
node scripts/agent-gates/diff-budget.mjs --base origin/main
node scripts/agent-gates/prove-red.mjs --base origin/main --cmd "npm test -- {files}"
```

## Verify the gates themselves

```bash
cd level-1-repo-hygiene/gates
npm ci --no-audit --no-fund
node --test comment-gate.test.mjs gates.test.mjs
```
