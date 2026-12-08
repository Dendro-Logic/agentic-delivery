# Dendro Logic Agentic Delivery Blueprint

**Open engineering methodology, deterministic Node gates, tested skills, and multi-agent repo patterns for shipping reliable software with coding agents.**

Authored by Mike McGreal at [Dendro Logic](https://dendro-logic.com/methodology/). Built and refined across both greenfield products and 70+ repository legacy estates.

## Why this exists

Experienced engineers are right to be sceptical of AI coding tools: vanilla sessions start blind, repeat past mistakes, pass their own weak tests, and quietly ship half-wired features. Changing the model rarely fixes that. Putting real engineering rules, deterministic checks, and independent review around the model does.

In my own work all of it sits on a specialised brain: repo maps, integration contracts, a glossary, freshness checks, and the decisions and gotchas captured as each session runs. Every session searches it first, which is what makes long-running tasks and deep work in established codebases possible. The skills here run without one. The brain is a private, self-hosted service and is not in this repository. See [The brain underneath](handbook/00-overview.md#the-brain-underneath).

This repository packages the rules, checks and skills into **three depths of adoption** so a team can adopt Level 1 in an hour without buying into Level 3 orchestration on day one:

| Level | Adopt in | What is runnable out of the box | Directory |
|---|---|---|---|
| **Level 1: Repo hygiene & gates** | 1 hour | Cross-harness rules (`.md` + `.mdc`), boring-code pairs, deterministic Node gates (`comment-gate`, `diff-budget`, `prove-red`), repo templates, `team-scope.schema.json`, and a drop-in GitHub Actions PR workflow | [`level-1-repo-hygiene/`](level-1-repo-hygiene/README.md) |
| **Level 2: Gated build & hardening** | 1 day | Four tested skills (`refine-unit`, `do-it-right`, `shakedown`, `vetted-doc`) with `routing-eval.jsonl` trigger tests, Claude Code plugin marketplace support, and a drift-checking installer (`install.py`) | [`level-2-build-and-hardening/`](level-2-build-and-hardening/README.md) |
| **Level 3: Parallel scale & memory** | Multi-agent / team scale | Runnable conflict-free per-unit ledger scripts, capabilities index, CI layout guard, and fail-open Stop hook, plus a short architecture overview of how the Team Brain and the Drawing Office / Yard planner-builder split fit on top | [`level-3-parallel-scale/`](level-3-parallel-scale/README.md) |

> **What is runnable and what is private:** Everything in Level 1, Level 2, and the Level 3 ledger scripts and Stop hook runs directly on your machine and in CI. The Team Brain (a cross-repo MCP memory server) and the Yard dispatcher are private, self-hosted services and are not in this repository. [`parallel-fanout-blueprint.md`](level-3-parallel-scale/architecture/parallel-fanout-blueprint.md) is a short overview of how they fit together, and the engineering write-ups linked from [The brain underneath](handbook/00-overview.md#the-brain-underneath) describe the brain's design.

## Quickstart

### Option A: Install Level 2 skills via the Claude Code marketplace

In Claude Code, add the marketplace and then install:

```text
/plugin marketplace add Dendro-Logic/agentic-delivery
/plugin install agentic-delivery@dendro-logic
```

### Option B: Bootstrap any repository with Level 1 or Level 3

Clone this repo once, then initialise your target repository without overwriting any existing files:

```bash
git clone https://github.com/Dendro-Logic/agentic-delivery.git
cd agentic-delivery

# Preview what will be added (Level 1 rules, Node gates, templates, and PR CI workflow)
python install.py init --repo /path/to/your-repo --level 1 --with-ci --dry-run

# Apply Level 1 (or pass --level 3 to also add per-unit ledger scripts and Stop hook)
python install.py init --repo /path/to/your-repo --level 1 --with-ci

# Install the TypeScript parser used by comment-gate.mjs
cd /path/to/your-repo/scripts/agent-gates
npm ci --no-audit --no-fund
```

### Option C: Link Level 2 skills directly for Claude Code, Codex, or custom profiles

```bash
# Default (~/.claude)
python install.py link
python install.py check

# Or target another harness / project-local profile
python install.py link --profile ~/.codex
python install.py link --profile /path/to/your-repo/.claude
```

(`install.py` uses directory junctions on Windows and symlinks on macOS/Linux, refuses to overwrite edited local copies, and exits `1` on drift.)

## Read the handbook

- [00. Overview: why rules and gates beat prompting (and how this compares)](handbook/00-overview.md)
- [01. Level 1: Repo hygiene and deterministic gates](handbook/01-level-1-repo-hygiene.md)
- [02. Level 2: The gated build loop and adversarial shakedown](handbook/02-level-2-gated-build-loop.md)
- [03. Level 3: Institutional memory, parallel ledgers, and the Yard](handbook/03-level-3-parallel-scale.md)
- [04. Evaluating primitives: routing evals, model tiers, and fixing the root rule](handbook/04-evaluating-primitives.md)

## Run the full verification suite on this repo

```bash
cd level-1-repo-hygiene/gates && npm ci --no-audit --no-fund && cd ../..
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
