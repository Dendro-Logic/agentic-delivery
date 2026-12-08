---
name: do-it-right
description: >-
  Use whenever you are about to write or change code: build a feature,
  implement something, add a component or endpoint, fix a bug, make something
  faster, optimise a slow query, or change how permissions or access are
  checked. Also fires on "do it right", "the loop", "build loop", "follow
  the loop". Runs a four-phase build loop: plan and vet, implement test-first,
  independent review plus deterministic gates, and real-flow browser
  verification before shipping.
---

# The four-phase build loop ("Do It Right")

A build discipline for shipping features and fixes that hold up. It exists
because passing type-checks, the build, and a wall of unit tests is **not the
same** as being correct: in the incident that created this loop, a single
independent review pass caught seven real bugs - including a privacy leak - in
code that had already passed type checks, the build, and 118 unit tests. Review
and end-to-end verification are part of *building*, not an optional pass
afterwards.

## Contract

A unit of work is **not done** until all four gates pass with pasted evidence:

1. **Independent second-context review:** A genuinely different context (a
   fresh subagent or a different model API) returns **no medium-or-higher
   findings**, or each remaining finding is explicitly accepted by the owner
   with a recorded reason in the commit body. Self-review by the authoring
   context never clears this gate.
2. **Saved end-to-end test green:** The feature's E2E test is committed to the
   suite and actually run green. Green-in-principle is not green.
3. **Real user flow observed in the deployed browser:** For any user-facing
   behaviour, drive the actual flow (navigate, act, observe the real state
   change) in a real browser against the deployed target environment. Deployed
   does not equal verified. If you cannot run the live browser walk, state so
   plainly and mark the change **NOT verified**.
4. **Isolated services torn down:** Stop every isolated stack, local database
   container, emulator, dev server, or tunnel started by this session before
   declaring completion or removing a worktree. Leave shared services untouched.

## Gate cadence: local first, push per batch

Run the full gates once per **feature batch**, not per commit:
1. Build and prove every behaviour locally (focused unit/integration tests,
   local dev server, local gates). Commit small steps locally as you go.
2. Push once when the feature batch is ready and every local gate is green.
   Per-commit pushes cancel in-flight CI runs and waste time and tokens.
3. Walk the deployed batch end to end once, collect every error found, fix them
   together locally, push once, and walk again until clean.

## Handling review comments

Verify every review comment (human, bot, or AI reviewer) against the codebase
before editing code:
- **Valid finding:** fix it, add or strengthen a test if appropriate, and quote
  the evidence.
- **False positive or bad suggestion:** push back with the exact `file:line`
  proof rather than complying blindly.

## The four phases (load one at a time)

Keep context lean by reading each phase file only when entering that phase, and
maintain a single running scratchpad outside the repo root
([references/implementation-notes.md](references/implementation-notes.md)):

1. **Phase 1 - Plan and vet** ([references/phase-1-plan-vetting.md](references/phase-1-plan-vetting.md)):
   ground in project memory / capabilities index / ADRs, falsify assumptions
   against code, choose the simplest design seam, agree acceptance tests.
2. **Phase 2 - Implement test-first** ([references/phase-2-implementation.md](references/phase-2-implementation.md)):
   write honest failing tests first, implement boring code following existing
   repo patterns, prove tests fail without the fix (`prove-red.mjs`).
3. **Phase 3 - Deterministic gates and independent review** ([references/phase-3-review.md](references/phase-3-review.md)):
   run `diff-budget.mjs`, `comment-gate.mjs`, `prove-red.mjs`, static analysis,
   then dispatch an independent second-context reviewer. Fix every real finding
   and tighten the root primitive so recurring bugs stay gone.
4. **Phase 4 - Verify, record, and ship** ([references/phase-4-ship.md](references/phase-4-ship.md)):
   run the saved E2E suite, walk the deployed flow in a browser, update the
   per-unit ledger and capabilities index in the same PR, tear down isolated
   services, and hand over with evidence.

## Output format

End every completed unit with a structured evidence summary:
1. **What changed** (files touched and one-line summary per file).
2. **Local gates run** (`diff-budget`, `comment-gate`, `prove-red`, type-check, lint, unit tests) with exact pass/fail output.
3. **Independent review verdict** (reviewer context/model, findings raised, how each was resolved or refuted).
4. **End-to-end and live browser verification** (saved test path + command output, deployed URL walked + observed outcome, or explicit `NOT VERIFIED` with reason).
5. **Cleanup and primitive improvements** (isolated services stopped, and any rule/gate tightened from lessons found).

## Anti-patterns

- Declaring "done" after unit tests pass and CI turns green without watching the deployed user flow.
- Treating self-review by the authoring session as the independent review gate.
- Pushing commit-by-commit to trigger CI repeatedly instead of batching local verification.
- Dropping ad-hoc notes files into the repository root instead of the designated scratchpad.
- Leaving isolated dev servers, containers, or emulators running at handoff.

## Tools used

- Local git, test runner, type-checker, linter, and Level 1 Node gates (`comment-gate.mjs`, `diff-budget.mjs`, `prove-red.mjs`).
- Team brain / grounding-pack tool during Phase 1: optional, and the biggest single gain for long-running work in an established codebase (handbook 00, "The brain underneath").
- Independent subagent or external-model review API during Phase 3.
- Real browser tool against the deployed environment during Phase 4.
