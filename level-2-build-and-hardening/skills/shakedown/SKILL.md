---
name: shakedown
description: >-
  Use when taking an existing or agent-built app from "built but unvetted" to
  "vetted and trusted" - a disciplined adversarial hardening pass over a surface
  that already exists. Fires on "shakedown", "shake it down", "harden this",
  "vet the app", "is this actually solid", "stress-test the whole thing", or a
  request to find the gaps, foot-guns, fabricated-data panels, and duplicate
  agent-built code before real users hit them. Not for building a new feature
  (use do-it-right for that) - Shakedown attacks work that is already there,
  drives the real flow in a browser, and gates every fix behind an independent
  second context. Runs a six-phase campaign that loops until it goes quiet, then
  reports for signoff.
---

# Shakedown - the adversarial hardening campaign

A discipline for taking a surface that was *built* and proving - or breaking -
every claim of "done" before real users trust it. It exists because agent-built
software looks finished long before it is: tests pass, screens render, reviews
say ship, and the primary-action button can still be broken for every user.
An agent optimises for "looks done" - plausible code, plausible tests, plausible
dashboards with invented numbers. What it rarely does is **attack its own work**:
drive the real button, ask "can this leak?", check whether a component is actually
wired in or just present. Shakedown is that attack, run as a campaign.

It does **not** build features. It takes an existing surface and vets it on real
data, in a real browser, with a second set of eyes on every fix. Named for the
shakedown cruise: you sail a new vessel hard yourself before you hand it to
passengers.

## Contract

Every finding in the final report clears these five gate rules, or it is not
trusted:

1. **Real-flow, no synthetic verification.** Drive the actual button or endpoint
   and inspect the real state delta - a balance that drops by exactly 8, a row
   that now carries a UUID. Not a unit test, not a mock, not "the deploy
   succeeded". Deployed does not equal verified. Use a real browser against the
   deployed build for anything user-facing.
2. **Two-context, no fix on self-review.** A different context - ideally a
   different model - signs off every fix. The context that wrote a change cannot
   clear it.
3. **Repro-first, never fabricate a fix.** Every finding is confidence-rated and
   backed by a reproduction. A phantom bug is dismissed with evidence, never
   "fixed" with plausible code.
4. **Clean-up, zero residue.** Every probe tears down its throwaway orgs, users,
   and rows, and the teardown is verified.
5. **Proportion, match process weight to change size.** A two-line config fix does
   not get the full loop. A money or auth path does.

## The eight operating principles

Each earned its place from a real production failure:

1. **Ground truth before you touch anything.** Read the build ledger, the
   capabilities index, and the code before acting. Never propose or build before
   confirming what already exists.
2. **Audit reality as well as correctness.** Per component, ask three things a test
   never will: is it *wired in*, does it use *real data* or invented data, is it a
   *duplicate* of something that already works?
3. **Probe adversarially, not happy-path.** Ask falsifiable questions: can org A
   write to org B, does a hung upstream leak a reservation, does a double-submit
   double-charge?
4. **Deployed does not equal verified - walk the real app.** Drive the actual
   control in a real browser against the deployed build and inspect the real
   state change.
5. **The gate is a second context, with independent review.** Self-review does not
   count. A different context, ideally a different model, signs off every fix.
6. **One bug means audit the pattern - and fix the primitive.** Every fix ends
   with two questions: "where else does this shape occur?" (sweep for siblings),
   and "which instruction, skill, or deterministic gate let this ship?" Tighten
   the root primitive so the failure class does not recur next session.
7. **Reproduce before fixing, never fabricate.** Confidence-rate every finding and
   back it with a reproduction. Dismiss a phantom with evidence, do not patch it.
8. **Track as you go, so it compounds.** Update the project record *during* the
   work, not after, so round two is never surprised by round one.

## The reality audit - the distinctive part

Generic QA hunts for broken code. Agent-built apps fail differently - they
accumulate things that *look* finished. Shakedown hunts four named signatures:
**THEATRE** (fabricated data behind a polished UI), **DEAD** (built but never
wired in), **DOUBLE** (two implementations of the same job, both shipping),
**RE-BUILT** (net-new work recreating something already present). Full guide:
[references/reality-audit.md](references/reality-audit.md).

## The campaign - six phases, one loop

Sequential the first time through, then **P2 to P5 loops** until consecutive
rounds surface nothing new. Each phase has an explicit exit condition:

- **P0 Orient** - build a ground-truth map: what exists, what is wired in, what is
  real-data versus theatre, what is flagged off.
- **P1 Map** - lay out the vet matrix (every module by every cross-cutting
  dimension), assign every cell: probe, skip-with-reason, or already-covered.
- **P2 Probe** - one adversarial, self-cleaning probe per live cell, against a real
  environment.
- **P3 Fix** - reproduce, minimal fix, sibling-audit the pattern, independent
  review, real-flow verify (`do-it-right` runs here).
- **P4 De-dup and reality audit** - run the four-signature hunt across the touched
  surface. One authoritative implementation per capability, no fabricated-data
  surfaces live.
- **P5 Verify and record** - real-flow proof, a saved end-to-end test, and the
  project record updated in the same change.

Detailed references:
- Phase mechanics and loop exit rules: [references/phases.md](references/phases.md)
- Eight-dimension vet matrix (isolation/authz, money/idempotency, resilience, async/consistency, input/injection, correctness/contracts, reality/dedup, UX/motion/viewport ergonomics): [references/vet-matrix.md](references/vet-matrix.md)
- Gears (`quick` vs `campaign`), fan-out limits, and human pause rules: [references/running-the-campaign.md](references/running-the-campaign.md)

## Output format

End every shakedown with a structured signoff report containing:
1. **Scope and depth** (`quick` or `campaign`), environment tested, and rounds run.
2. **Vet matrix summary** (cells probed, passed, failed, skipped with reason).
3. **Verified findings and fixes** - each citing reproduction steps, sibling sweep result, independent reviewer verdict, saved E2E test path, and live browser observation.
4. **Reality audit outcomes** - every `THEATRE`, `DEAD`, `DOUBLE`, or `RE-BUILT` surface found and its resolution.
5. **Open human decisions** - anything irreversible, product-ambiguous, or blocked on access.
6. **Primitive fixes** - which rule, skill, or deterministic gate was tightened so each bug class stays gone.

## Anti-patterns

- Probing before mapping the vet matrix (turns into random clicking).
- Treating unit tests or green CI as proof that the deployed flow works.
- Fixing a finding without first reproducing it or without an independent second-context review.
- Leaving synthetic test orgs, accounts, or rows behind after a probe.

## Tools used

- Local git, test runner, and build toolchain for reproduction and fixes.
- Real browser automation against the deployed target environment for real-flow verification.
- Subagent or external-model review tool for independent second-context signoff.
