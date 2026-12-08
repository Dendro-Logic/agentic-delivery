---
name: refine-unit
description: >-
  Break an epic, plan document, or oversized ticket into build-ready units, each
  a whole feature one agent or engineer ships in a single pull request, grounded
  in your project memory or codebase map. Fires when asked to refine, break down,
  slice, or groom an epic or plan into buildable units. Produces a refinement
  brief plus proposed unit specs for human approval - never writes tracker or
  ledger files without explicit signoff.
---

# Refine unit - epic to build-ready units, grounded first

Turn an epic, architecture plan, or oversized ticket into build-ready units
grounded in real repository facts rather than guesses. Every unit should be a
whole, reviewable feature that one session can implement, test, review, and ship
in one pull request.

## Contract

1. **Ground before slicing.** If a team brain or grounding-pack tool is
   available, pull the grounding pack for the epic and target repository first.
   Treat reported gaps as open questions (never paper over them) and unknown
   vocabulary as terms to confirm before anchoring a unit. If no brain tool is
   configured on this host, state that explicitly and ground directly against
   the repository checkout (`PLATFORM-CAPABILITIES.md`, ADRs, gotchas, and
   target files).
2. **Falsify load-bearing claims.** Verify every key claim in the epic against
   the real codebase before it shapes a unit. A claim that fails becomes a
   correction on the brief, and a claim you cannot check is labelled an explicit
   assumption.
3. **Whole-feature seams only.** Never slice one feature into thin horizontal
   layers (migration PR, API PR, UI PR) that create dependent chains. Keep each
   unit a vertical, shippable feature. If an oversized unit is genuinely one
   feature, tighten its spec rather than splitting it artificially.
4. **Never write without approval.** Present the refinement brief first. Write
   unit files or tickets only after the human approves them (wholesale or per
   unit), and never mark a unit ready for unattended dispatch without explicit
   signoff.

## Refinement workflow

1. **Read the epic in full** plus existing capability indexes, ADRs, and known
   gotchas for the target area.
2. **Identify breakdown seams** - list the independent features inside the epic
   with a one-line reason for each boundary.
3. **Draft proposed units** - for each unit include:
   - `id` (kebab-case, maps to `feat/<id>`) and `title`
   - Acceptance criteria, explicitly tagged `extracted` (from the spec) or
     `derived` (inferred and needing confirmation)
   - `complexity` (`xs | s | m | l | xl`) with a one-line justification
   - `model_tier` (`frontier | local | default`) - pin `local` only for a
     self-contained module of deterministic pure logic with a complete spec and
     no security, migration, or subtle UI judgement. When unsure, use `default`
     or `frontier`: wasting tokens is recoverable, shipping a silently broken PR
     is not.
   - `dependencies` between proposed units
   - **Predicted blast radius** - the files and sibling repos the unit is
     expected to touch (scored against the real diff after merge so planning
     accuracy improves over time).
4. **Compile a fact ledger** - every load-bearing claim paired with its proof
   (`file:line`, ADR, or spec section) or an explicit `ASSUMPTION` tag.
5. **Surface open questions** - unresolved product decisions, gaps from the
   grounding pass, and uncertain derived acceptance criteria.

## Output format

Return one structured refinement brief containing:
1. **Grounding summary** (sources checked, and any unavailable brain/context tools named explicitly).
2. **Breakdown seams** (why each boundary exists).
3. **Proposed units** (metadata block, tagged acceptance criteria, complexity, model tier, dependencies, predicted blast radius).
4. **Fact ledger** (claim, evidence or `ASSUMPTION`, correction if falsified).
5. **Open questions for signoff** (numbered, concrete choices).

## Anti-patterns

- Slicing one feature horizontally into migration-only or schema-only PRs when a vertical slice fits.
- Guessing acceptance criteria without tagging them as derived.
- Writing tracker tickets or marking units ready for autonomous dispatch before human approval.
- Routing complex auth, billing, or migration units to a weak/local model tier to save tokens.

## Tools used

- Team brain / grounding-pack MCP tool: optional, and the biggest single gain in an established codebase (fails cleanly to explicit repo grounding when absent).
- Local repository search and file read tools to falsify claims against code.
- File write tools only after explicit human approval.
