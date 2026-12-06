# 01. Level 1: Repo hygiene and deterministic gates

Start here. Level 1 works on any repository, needs zero external infrastructure, and pays back on the very first pull request.

## 1. Keep repo instructions short and pointed at one source

Long `CLAUDE.md` files rot. Keep the repo root pointer under 100 lines: what the service owns, exact build/test commands, a tight directory map, non-obvious traps, and links to canonical rules. Use `level-1-repo-hygiene/templates/CLAUDE.md.template` and `AGENTS.md.template` so Claude Code, Cursor, Codex, and Copilot all point to the same underlying rules instead of maintaining divergent copies.

## 2. Ship rules in both `.md` and `.mdc` (and enforce parity in CI)

Different harnesses load always-on rules from different paths. `level-1-repo-hygiene/rules/` keeps `engineering-rules.md` and `engineering-rules.mdc` identical apart from the Cursor frontmatter, and `tests/test_authoring_skills.py` fails CI if they ever drift apart. Pair them with `write-it-boring.md` so agents see concrete bad-vs-good examples of over-abstraction, boolean flag parameters, and swallowed errors.

## 3. Move checkable rules into deterministic scripts

Never rely on a model remembering a formatting or test rule when a short Node script can check it in 200ms:

- **`comment-gate.mjs`** parses JS/TS with the TypeScript compiler API (plus a string-aware scanner for Python and `#` scanner for shell/YAML) so `//` inside strings, URLs, or JSX never triggers false positives. It flags added comment blocks over 2 lines, docblocks over 6 lines, or files with over 25% added comment lines. Advisory (exit `0`) by default - pass `--strict` to fail CI, `--staged` for pre-commit checks, or `--hook` for a Claude Code `PostToolUse` hook.
- **`diff-budget.mjs`** separates production lines from test, doc, and lockfile lines, reports the production-to-test ratio, and can enforce a ceiling for a repo whose own contribution rules set one (`--enforce --max <lines>`).
- **`prove-red.mjs`** temporarily reverts production edits to the merge base inside a clean working tree, runs the changed tests, and verifies they actually fail without the fix (catching tautological tests that would have passed on untouched code).

## 4. Declare team scope as a filter, never a permission

When shared skills move across teams in one organisation, hardcoding repository names or board keys inside skills breaks reuse. `level-1-repo-hygiene/templates/team-scope.schema.json` lets each team declare its own repositories, issue-tracker projects, channels, and verification URLs in one validated JSON file. The scope only narrows what a skill reads - actual access always stays bounded by the operator's own tokens.
