# The campaign - six phases, one loop

Sequential the first time through, then **P2 to P5 loops** until it goes quiet.
Every phase has an explicit **exit condition**, so the run knows when a stage is
done rather than stopping when it runs out of ideas. Read this file on entering
the phase work, not all at once.

## P0 - Orient

Build a ground-truth map before touching anything (principle 1). Do not propose or
fix a single thing until you can say, in writing, what the surface actually is.

Read, in this order:

- the project's **record of what is done** - a status ledger, build log, changelog,
  or capabilities index, whatever the repo keeps. If it keeps none, note that and
  the findings report becomes the record.
- the **code** for the surface in scope - what is imported and rendered versus what
  merely exists in the tree.
- the **tests** - what they actually assert, and (the tell) what they assert
  against invented data rather than real behaviour.
- the **deploy topology** - how this ships, which environment is safe to probe, how
  a change reaches the deployed build.

Flag as you read: what is wired in, what is real-data versus theatre, what is
feature-flagged off, and any item the record already lists as known-open (do not
re-discover it as novel).

**EXIT** - a written map of the surface and its known-open items, cited to source.

## P1 - Map the surface

Lay out the **vet matrix**: every module in scope down one axis, every cross-cutting
dimension across the other. The dimensions and the adversarial question each asks
are in [vet-matrix.md](vet-matrix.md). Coverage is decided deliberately, not by
whatever catches the eye, so nothing is silently skipped.

Assign **every cell** one of three states:

- **probe** - a live cell that gets an adversarial probe in P2.
- **skip-with-reason** - out of scope or not applicable, and *why* (recorded, not
  silent).
- **already-covered** - a real, existing test or a prior verified finding already
  proves this cell. Cite it.

**EXIT** - a matrix where every cell carries one of those three states.

## P2 - Probe

One adversarial probe per live cell, run against a **real** (non-prod) environment.
Each probe is a **falsifiable question with a positive control**, and each **cleans
up after itself**. Probe hygiene - the falsifiable-question shape, the positive
control, and the self-cleaning teardown - is in [vet-matrix.md](vet-matrix.md).

For **depth: campaign**, dispatch probes in parallel across the matrix (see the
fan-out ceiling in [running-the-campaign.md](running-the-campaign.md)). For
**depth: quick**, run them in sequence.

Rank every finding and **confidence-rate** it (principle 7). A low-confidence
finding is a hypothesis, not a result - it carries into P3 to be reproduced or
dismissed, never reported as fact.

**EXIT** - a ranked, confidence-rated findings list, and **zero residue** in the
environment (teardown verified, not assumed).

## P3 - Fix

Per finding, in order:

1. **Reproduce** - build a tight, red-capable reproduction before touching a
   fix. If it will not reproduce, it is a phantom: dismiss it with the evidence,
   do not patch it (principle 7). A confidently-stated finding that has no repro
   is the most expensive thing to "fix".
2. **Minimal fix** - the smallest change that closes the real root cause, not the
   symptom.
3. **Sibling-audit the pattern and tighten the primitive** (principle 6) - sweep for
   siblings ("where else does this exact shape occur?"), then tighten the root primitive
   or deterministic gate if a recurring agent miss let the bug through.
4. **Independent review** - at least one different-context, ideally different-model
   reviewer signs off (the two-context gate). Run `do-it-right`'s review here.
5. **Real-flow verify** - drive the fixed flow in a real browser against the
   deployed build and watch the real state change (gate rule 1).

This phase invokes `do-it-right` in place - do not re-invent it.

**EXIT** - each fix reviewed clean and proven on real data, siblings logged or
fixed.

## P4 - De-dup and reality audit

Run the **four-signature hunt** (THEATRE / DEAD / DOUBLE / RE-BUILT) across the
touched surface. Full detail and the consolidation rules are in
[reality-audit.md](reality-audit.md). The one rule to hold here: **consolidate
towards the accurate version, never towards theatre**. Delete dead code, collapse
doubles to the one authoritative implementation, and never keep the prettier
fabricated-data version over the plainer real-data one.

**EXIT** - one authoritative implementation per capability, no fabricated-data
surfaces live.

## P5 - Verify and record

Close the loop so the next session can trust the record:

- **Real-flow proof** of the touched behaviour on the deployed app.
- A **saved end-to-end test** in the suite and green (not a throwaway probe - the
  durable spec).
- The **project record updated in the same change** - ledger, capabilities index,
  changelog, whatever P0 read. Mark completed things completed (principle 8). A
  stale record is why the next round gets surprised.

**EXIT** - green saved e2e, record current, findings handed to the report.

## The loop - P2 to P5 until it goes quiet

After P5, do not stop on a simple counter and do not loop forever. Loop **P2 to P5
until N consecutive rounds surface nothing new** (a small N, e.g. 2, is a sane
default - agree it with the human at kickoff). A single "found nothing" round can
miss the tail, and loop-until-literally-dry never terminates. N consecutive quiet
rounds is the balance.

## The run, end to end

One initiation to signoff. The two amber moments are where it hands back to you.

```
Initiate (scope + depth)
   -> P0 Orient
   -> P1 Map (build the vet matrix)
   -> P2 Probe (adversarial, real env, self-cleaning)
   -> Findings?
        no  -> P4
        yes -> P3 Fix (reproduce, minimal fix, sibling-audit)
               -> Independent review + real-flow verify
               -> Design call or irreversible?
                    yes -> PAUSE, ask the human -> back to review
                    no  -> P4
   -> P4 De-dup + reality audit
   -> P5 Verify + record (e2e, ledger, capabilities)
   -> N rounds gone quiet?
        no  -> back to P2 (keep hunting)
        yes -> Findings report
               -> Human signoff
                    changes  -> back to P2
                    approved -> done: vetted and trusted
```

The pause points (where and why the run stops for you) are in
[running-the-campaign.md](running-the-campaign.md).

## The findings report - one canonical shape

So every run reads the same and every finding is act-on-able cold. One entry per
finding, ranked by severity:

```markdown
### [SEV] <short title>            (Critical / High / Medium / Low)
- **Signature/dimension:** THEATRE | DEAD | DOUBLE | RE-BUILT | <matrix dimension>
- **Confidence:** high | medium | low
- **Repro:** the exact command / clicks that make it go red (already run, output shown)
- **Fix:** what changed, or "dismissed - phantom" with the evidence, or "design
  call - awaiting human" with the options
- **Sibling sweep:** where else this shape was checked, and what it found
- **Verify status:** real-flow verified (how) | not verified (why) | not applicable
- **Record updated:** the ledger/index line changed in the same change
```

A finding with no repro and no "dismissed - phantom" evidence does not go in the
report. "Verified" is owned by the real-flow check and the independent reviewer,
never by the author's say-so.
