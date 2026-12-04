# Level 2: Gated build and hardening loop

Adopt this layer once Level 1 rules and gates are in place. It turns ad-hoc prompting into four tested, composable skills with explicit contracts and trigger evaluations.

## Included skills

| Skill | Job | Where it sits |
|---|---|---|
| `refine-unit` | Ground an epic in repo/brain reality and slice it into vertical, PR-sized units with complexity, model-tier routing, and predicted blast radius | Before building |
| `do-it-right` | Four-phase build loop: plan and vet, TDD + `prove-red`, deterministic gates + independent second-context review, and live browser verification | During building |
| `shakedown` | Six-phase adversarial hardening campaign across 8 dimensions, hunting `THEATRE`, `DEAD`, `DOUBLE`, and `RE-BUILT` agent code | Hardening existing surfaces |
| `vetted-doc` | Claim-by-claim verification table + independent check + superseding stale sources in place before sending external docs | Release notes, proposals, decisions |

## Install via the Claude Code plugin marketplace

On Claude Code 2.1.275 or later:

```text
/plugin install agentic-delivery --marketplace Dendro-Logic/agentic-delivery
```

On earlier Claude Code builds:

```text
/plugin marketplace add Dendro-Logic/agentic-delivery
/plugin install agentic-delivery@dendro-logic
```

## Or link locally from a git checkout

Link all four skills from a main checkout into your profile (`~/.claude` by default, or pass `--profile` for `~/.codex` or a project-local `.claude` folder):

```bash
python install.py link
python install.py check
```

`install.py` uses directory junctions on Windows and symlinks on macOS/Linux, backs up identical copies safely without deleting anything, refuses to overwrite modified local copies, and exits `1` on drift or uncommitted edits under `level-2-build-and-hardening/skills/`.
