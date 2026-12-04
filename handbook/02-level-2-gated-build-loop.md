# 02. Level 2: The gated build loop and adversarial shakedown

Level 1 keeps individual edits clean. Level 2 establishes a repeatable delivery loop from epic shaping through independent verification and external communication.

## The four core skills

1. **`refine-unit` (before building):** Grounds an epic in real code and team memory, falsifies load-bearing assumptions, slices along whole-feature vertical seams (never horizontal migration-then-API-then-UI chains), assigns complexity and model tier, predicts blast radius, and waits for human signoff before writing unit files.
2. **`do-it-right` (building):** Runs a four-phase loop where each phase file loads on demand to protect context budget:
   - Phase 1: Plan and vet against existing capabilities and real code.
   - Phase 2: Test-first implementation plus `prove-red.mjs`.
   - Phase 3: Level 1 deterministic gates plus an **independent second-context review** (fresh subagent or different model).
   - Phase 4: Saved E2E suite, **live browser walk of the deployed flow**, per-unit ledger update, and isolated service teardown.
3. **`shakedown` (hardening existing surfaces):** Agent-built apps accumulate work that *looks* finished. Shakedown runs a six-phase campaign across an 8-dimension vet matrix (isolation/authz, money/idempotency, resilience, async/consistency, input/injection, correctness/contracts, reality/dedup, UX/motion/viewport ergonomics) hunting four signatures: `THEATRE`, `DEAD`, `DOUBLE`, and `RE-BUILT`.
4. **`vetted-doc` (external communication):** Applies the same evidence discipline to release notes, proposals, changelogs, and decision registers. Every checkable line goes into a paired `<doc>-vet.md` table proved against live state or merged code, checked by an independent second context, with stale source records marked `SUPERSEDED` in place.

## Why independent review and live browser walks are non-negotiable

The authoring session shares every blind spot that produced the code. A separate context (ideally a different model family) catches missing authorisation checks, race conditions, and silent fallbacks that unit tests miss. Likewise, "deployed and green" does not prove a button is wired or a layout works on real data - watching the actual flow in a browser closes that gap.

## Local-first batch cadence

Run focused tests, local dev servers, and deterministic gates locally per commit, then push once per feature batch. Per-commit pushes cancel in-flight CI pipelines and waste compute without adding signal.
