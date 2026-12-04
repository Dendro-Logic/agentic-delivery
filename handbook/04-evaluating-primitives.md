# 04. Evaluating primitives: routing evals, model tiers, and fixing the root rule

Most teams test application code and never test the prompts, skills, or rules that steer their agents. As a skill library grows past five or six skills, silent routing collisions and instruction drift become the primary cause of erratic agent behaviour.

## 1. Treat `description` frontmatter as a public API

Harnesses decide which skill to load by matching the user's request against each skill's `description`. Pair every skill with a `routing-eval.jsonl` fixture containing both positive triggers (`"expected": true`) and near-miss negative triggers (`"expected": false`). Run `tests/test_authoring_skills.py` in CI to catch missing fixtures, malformed frontmatter, broken relative links, and overlapping keyword vocabularies between sibling skills.

## 2. Check for link drift across machines and profiles

Copying skills by hand into `~/.claude/skills` guarantees silent drift within a fortnight. `install.py link` replaces each skill folder with a directory junction (Windows) or symlink (macOS/Linux) pointing at the main checkout, backs up identical copies safely, refuses to overwrite locally modified copies, and `install.py check` exits non-zero on any drift or uncommitted edit.

## 3. Pin model tiers inside the workflow

Cost discipline belongs in the workflow definition rather than in an engineer's head:
- **Deterministic script (no LLM):** comment checks, diff budgets, ledger layout validation, link closure, style lints.
- **Local / low-cost model:** bounded pure transforms, mechanical refactors with complete specs, background classifiers.
- **Frontier model:** ambiguous planning, architecture, security-sensitive changes, and independent cross-model reviews.

Related article: [Routing work to models by complexity](https://dendro-logic.com/engineering/routing-work-to-models-by-complexity-deterministic-routers-and-light-llm-triage/).

## 4. Fix the primitive, not only the code

Every review finding or shakedown bug ends with one extra question: **which rule, skill, or deterministic gate let this slip through?** Patching only the application bug guarantees another session will repeat it next month. Tightening the root primitive - preferring a deterministic check over another paragraph of prose - makes every fix compound across the whole estate.
