# Level 1: Repo hygiene and deterministic gates

Adopt this layer in an hour on any repository, with any coding harness (Claude Code, Cursor, Codex, Copilot, OpenCode).

## What is here

- `rules/engineering-rules.md` - always-on rules for Claude Code or generic Markdown harnesses.
- `rules/engineering-rules.mdc` - the exact same rules with Cursor `alwaysApply: true` frontmatter (verified in CI to stay identical to `.md`).
- `rules/write-it-boring.md` - concrete bad-vs-good code pairs that stop agents inventing abstractions, flag parameters, or defensive catch-and-continue blocks.
- `gates/comment-gate.mjs` - parser-backed check (TypeScript compiler API for JS/TS, string-aware scanner for Python, `#` scanner for shell/YAML) that flags verbose narration comments added in a diff. Advisory (exit `0`) by default. Pass `--strict` to exit `1` in CI, `--staged` for pre-commit checks, or `--hook` for a Claude Code `PostToolUse` hook.
- `gates/diff-budget.mjs` - reports production lines changed vs test lines changed, excluding docs, lockfiles and generated files. Advisory by default, or pass `--enforce --max 300`.
- `gates/prove-red.mjs` - temporarily reverts production edits to the merge base and runs changed tests to prove they actually fail without the change.
- `templates/` - starter `CLAUDE.md`, `AGENTS.md`, and `team-scope.schema.json`.

## Adopt Level 1 in your own repository (5 steps)

1. Copy `rules/engineering-rules.md` and `rules/write-it-boring.md` into `docs/agent-rules/` in your repo.
2. If teammates use Cursor, copy `rules/engineering-rules.mdc` into `.cursor/rules/engineering-rules.mdc`.
3. Copy `templates/CLAUDE.md.template` to `CLAUDE.md` and `templates/AGENTS.md.template` to `AGENTS.md`, filling in your service's real commands and directory map.
4. Copy `gates/` into your repo (or keep one shared clone of this blueprint) and run `npm ci --no-audit --no-fund` inside `gates/` so `comment-gate.mjs` has the TypeScript parser.
5. Wire the three gates into your local pre-PR check or CI:

```bash
node gates/comment-gate.mjs --base origin/main --strict
node gates/diff-budget.mjs --base origin/main --enforce --max 300
node gates/prove-red.mjs --base origin/main --cmd "npm test -- {files}"
```

## Verify the gates themselves

```bash
cd level-1-repo-hygiene/gates
npm ci --no-audit --no-fund
node --test comment-gate.test.mjs gates.test.mjs
```
