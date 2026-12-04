# Contributing and skill authoring rules

Treat agent instructions, skills, and gates as executable production code. Every pull request runs the full Node and Python test suites, including authoring, hygiene, and end-to-end smoke checks.

## Authoring rules

1. **One source of truth for shared rules.** Never copy-paste rules across files without a test enforcing parity. `level-1-repo-hygiene/rules/engineering-rules.md` and `.mdc` are checked in CI so they cannot drift.
2. **Skill `description` frontmatter is a public API.** Harnesses route on `description`. Update `routing-eval.jsonl` in the same pull request whenever a description changes, and check for overlap with sibling skills.
3. **Every skill states a contract, output format, anti-patterns, and tools used.** `tests/test_authoring_skills.py` enforces these sections and validates every relative link inside a skill.
4. **Pin model tiers deliberately.** Where a workflow dispatches subagents or multi-tier work, name the cheapest sufficient tier (deterministic script, local model, or frontier model) rather than defaulting everything to the most expensive model.
5. **Fix the primitive, not only the code.** When a recurring agent failure surfaces, patch the code and tighten the root rule, skill, or deterministic gate so the same failure class does not come back.
6. **Keep the repository public-safe and cross-platform.** No hardcoded home paths, private IPs, or client-specific details. `tests/test_public_hygiene.py` enforces this in CI.

## Running checks locally

```bash
cd level-1-repo-hygiene/gates && npm install --no-audit --no-fund && cd ../..
node --test level-1-repo-hygiene/gates/comment-gate.test.mjs level-1-repo-hygiene/gates/gates.test.mjs
node --test tests/ledger.test.mjs
python -m ruff check install.py level-3-parallel-scale/hooks tests
python -m pytest -v
```
