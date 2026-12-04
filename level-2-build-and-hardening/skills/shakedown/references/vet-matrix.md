# The vet matrix - dimensions, construction, probe hygiene

The matrix is how P1 decides coverage **deliberately** rather than by whatever
catches the eye. Every module in scope down one axis, every cross-cutting dimension
across the other, every cell assigned. This file holds the dimensions (the columns),
how to build and assign the matrix, and the hygiene every P2 probe must follow.

## The dimensions - one axis of the matrix

Each column is phrased as the **adversarial question the probe must try to answer
"yes" to, and fail**. A probe that cannot fail is not a probe.

- **Isolation and authz** - can one tenant read or write another's data, by any
  route: API, RPC, storage, or a forged claim? Enumerate the routes, do not assume
  the UI is the only one.
- **Money and idempotency** - does a double-submit double-charge? Does a failure
  leave a charge with nothing delivered, or a delivery with nothing charged?
- **Resilience and failure paths** - when a dependency hangs or errors, does state
  leak: a held reservation, a wedged UI, a lost row, a half-written record?
- **Async and consistency** - two users, same record: last-write-wins silently? Does
  a slow response strand the interface or double-fire?
- **Input and injection** - does unbounded or hostile input reach a prompt, a query,
  an email, or the DOM unescaped? Includes prompt injection where input reaches a
  model.
- **Correctness and contracts** - does the value sent match what the callee expects:
  the right id (not the display number), the right type, the right unit? This is
  the class that passes every test because the test uses the same wrong value.
- **Reality and dedup** - is this wired in, on real data, and the only
  implementation, or is it theatre, dead, or a double? This column is the reality
  audit ([reality-audit.md](reality-audit.md)) expressed as a matrix cell.
- **UX, motion and viewport ergonomics** - on a real browser across compact
  (`360x780`), standard (`390x844`), and desktop/tablet viewports in both light and
  dark themes: do controls fall below `44x44px` hit areas, clip or collide with
  safe-area/gesture bars or soft keyboards (`vh` vs `dvh`), introduce accidental
  nested scroll containers, snap out of the DOM in `0ms` with no exit easing,
  declare dead CSS transitions (for example `transition-transform` paired with
  `left`/`top`, or invalid utility classes), or ignore `prefers-reduced-motion`?

Adapt the columns to the app. A CLI with no tenancy drops isolation and UX
ergonomics. An app that never takes money drops the money column. The point is to
choose the columns deliberately and record which you dropped and why, not to run
all eight by rote.

## Building and assigning the matrix

1. **List the modules** in scope down the rows - the real units of the surface, not
   files.
2. **Choose the columns** from the dimensions above, dropping any that do not apply
   (with the reason recorded).
3. **Assign every cell** exactly one state:
   - **probe** - live, gets an adversarial probe in P2.
   - **skip-with-reason** - not applicable or out of scope, and *why*. Recorded, so
     the skip is a decision, not an accident.
   - **already-covered** - a real existing test or a prior verified finding already
     proves this cell. Cite it - "covered by test X" or "verified round 1".

The matrix is the P1 exit artefact. A cell left blank is the failure this phase
exists to prevent - it is the silent skip that ships the bug.

## Probe hygiene - what every P2 probe must be

Three properties, non-negotiable:

- **A falsifiable question.** Not "does billing work" but "can org A write to org
  B's billing?" - a question with a definite yes/no that a run can answer. If you
  cannot state the failing answer in advance, sharpen the question until you can.
- **A positive control.** Prove the probe *can* detect the thing when it is present.
  A probe for a cross-tenant leak that never sees a leak, even a planted one, is not
  a passing probe - it is a broken instrument. Establish the control first, then run
  the real case.
- **Self-cleaning teardown.** The probe creates throwaway orgs, users, and rows,
  and it **tears them all down and verifies the teardown** (gate rule 4). Zero
  residue is a P2 exit condition. A probe that litters the environment has not
  finished, and a probe run against production without a throwaway convention is not
  run at all - see the environment contract in
  [running-the-campaign.md](running-the-campaign.md).

## Confidence-rating

Every finding a probe raises carries a confidence rating (principle 7). High means
"reproduced, this is real". Medium and low are hypotheses that carry into P3 to be
reproduced or dismissed - never reported as fact. A confidently-worded finding with
no reproduction is exactly the phantom the evidence standard exists to catch.
