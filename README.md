# Dendro Logic Agentic Delivery Blueprint

**Open engineering methodology, deterministic gates, tested skills, and multi-agent repo patterns for shipping reliable software with coding agents.**

Authored by Mike McGreal at [Dendro Logic](https://dendro-logic.com/methodology/). Built and refined across both greenfield products and 70+ repository legacy estates.

## Why this exists

Experienced engineers are right to be sceptical of AI coding tools: vanilla sessions start blind, repeat past mistakes, pass their own weak tests, and quietly ship half-wired features. Changing the model rarely fixes that. Changing the scaffolding around the model does.

This repository packages the working scaffolding into **three depths of adoption** so a team can adopt Level 1 in an hour without buying into Level 3 orchestration on day one:

| Level | Adopt in | What you get | Directory |
|---|---|---|---|
| **Level 1: Repo hygiene & gates** | 1 hour | Cross-harness engineering rules (`.md` + `.mdc`), boring-code pairs, deterministic Node gates (`comment-gate`, `diff-budget`, `prove-red`), thin repo templates, and a team-scope schema | [`level-1-repo-hygiene/`](level-1-repo-hygiene/README.md) |
| **Level 2: Gated build & hardening** | 1 day | Four tested skills (`refine-unit`, `do-it-right`, `shakedown`, `vetted-doc`) with `routing-eval.jsonl` trigger tests, output contracts, and a cross-platform drift-checking installer (`install.py`) | [`level-2-build-and-hardening/`](level-2-build-and-hardening/README.md) |
| **Level 3: Parallel scale & memory** | Multi-agent / team scale | Conflict-free per-unit build ledger, capabilities index, CI layout guard, fail-open Stop hook, and the Drawing Office / Yard architecture with institutional memory | [`level-3-parallel-scale/`](level-3-parallel-scale/README.md) |

## Read the handbook

- [00. Overview: why scaffolding beats prompting (and how this compares)](handbook/00-overview.md)
- [01. Level 1: Repo hygiene and deterministic gates](handbook/01-level-1-repo-hygiene.md)
- [02. Level 2: The gated build loop and adversarial shakedown](handbook/02-level-2-gated-build-loop.md)
- [03. Level 3: Institutional memory, parallel ledgers, and the Yard](handbook/03-level-3-parallel-scale.md)
- [04. Evaluating primitives: routing evals, model tiers, and fixing the root rule](handbook/04-evaluating-primitives.md)

## Quickstart

### 1. Run the Level 1 gates locally

```bash
cd level-1-repo-hygiene/gates
npm ci --no-audit --no-fund
node --test comment-gate.test.mjs gates.test.mjs
```

### 2. Link the Level 2 skills into your agent profile

```bash
python install.py link
python install.py check
```

(`install.py` defaults to `~/.claude`, or pass `--profile /path/to/profile`. It uses directory junctions on Windows and symlinks on macOS/Linux, refuses to overwrite edited local copies, and exits `1` on drift.)

### 3. Run the full verification suite

```bash
python -m pip install -e ".[dev]"
node --test level-1-repo-hygiene/gates/comment-gate.test.mjs level-1-repo-hygiene/gates/gates.test.mjs
node --test tests/ledger.test.mjs
python -m ruff check install.py level-3-parallel-scale/hooks tests
python -m pytest -v
```

`tests/test_e2e_smoke.py` proves all three levels against the working fixture repository in [`examples/sample-repo/`](examples/sample-repo/CLAUDE.md).

## Further reading

- Interactive methodology and skill walkthrough: [dendro-logic.com/methodology/](https://dendro-logic.com/methodology/)
- Engineering write-ups with real numbers and benchmarks: [dendro-logic.com/engineering/](https://dendro-logic.com/engineering/)
- Licence: MIT for code, scripts, skills, and schemas. CC BY 4.0 for `handbook/` prose ([LICENSE](LICENSE)).
