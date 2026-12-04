# Running the campaign - gears, pauses, environment

How a run is actually driven: which gear to run it in, when it stops and asks you,
and what it needs from the environment to probe safely.

## Two gears - the depth argument

The **depth** argument picks the gear. Agree it at kickoff. If the human does not
state one, infer from scope (a single flow leans quick, the whole app leans
campaign) and confirm rather than guessing silently.

### depth: quick - the solo pass

One agent, the six phases in sequence, a review subagent dispatched only at the P3
gate. Cheaper, single-threaded, faster to a verdict. Good for "is this one flow
solid?" and for a fast confidence check on a small surface. It still honours the
full evidence standard - it just does not fan out.

### depth: campaign - the fan-out

Orchestrated multi-agent. Parallel probes across the matrix, each finding
adversarially verified by an independent reviewer, then synthesised by the
orchestrator. Broad coverage, many probes at once, every finding verified before it
is trusted. Higher token cost, far higher thoroughness. This is how the strongest
parts of a real hardening pass run.

**Fan-out ceiling.** Default to one probe per live matrix cell, dispatched in
batches small enough to stay reviewable - a handful in flight at a time (3 to 5 is a
sane default), not the whole matrix at once. The orchestrator holds the findings
list. Raise the ceiling only when the surface is large and the probes are genuinely
independent. More parallel probes than you can synthesise is waste, not coverage.

**Verify each finding before trusting it.** In campaign mode a probe agent raising a
finding is a *claim*, not a result. A separate reviewer (a different context, ideally a
different model) reproduces or refutes it before it enters the report. A probe that
cannot back its claim with a repro is producing a hypothesis, and hypotheses do not
ship in the findings report.

## The pause protocol - human-in-the-loop, not headless

A campaign needs a human to unblock and decide. Knowing *when* to pause is part of
the skill. There are three kinds of pause. Stop and surface the decision - do not
guess and carry on.

- **STOP and ask** - anything **irreversible or outward-facing**. Promoting to prod,
  sending a changelog or any message, a destructive migration, deleting data. The
  run must not do these on its own initiative. Surface the action, wait for a clear
  yes.
- **YOUR CALL** - ambiguous **product decisions**. "Refund on an AI failure, and
  what counts as a failure?" Pricing, policy, product behaviour. These are not the
  run's to decide.
- **CONFIRM** - **scope and sequencing forks**, and any finding **whose fix is a
  design choice, not a correction**. "Audit the sibling pattern now, or after
  launch?" "Delete the fabricated panel, or rebuild it on real data?" How deep to
  go. Offer the options, take the steer.

In the end-to-end flow (see [phases.md](phases.md)) the pauses fall at two points:
after a fix's review when the fix is a design call or irreversible (loop back to
review once answered), and at the final signoff on the findings report (approved
ends the run, changes send it back to P2).

## The environment contract - probe safely

A probe writes to a real system to prove a real behaviour. That is only safe under
a convention agreed before P2 starts:

- **Non-prod by default.** Probes run against a development, staging, or otherwise
  disposable environment, never production, unless the human explicitly scopes a
  read-only prod check and confirms it.
- **Throwaway accounts and data.** Probes create throwaway orgs, users, and rows
  with a recognisable convention (a naming prefix, a marked test tenant) so residue
  is identifiable and nothing collides with real data.
- **Verified teardown.** Every probe tears its throwaway data down and **checks that
  it is gone** (gate rule 4). "Created and assumed cleaned" is not clean. Zero
  residue is a P2 exit condition.
- **Real credentials stay with the human.** Reuse an existing authenticated session
  for browser verification rather than entering credentials. Never wire a probe or a
  browser walk into an unattended scheduler.

If the environment cannot support this - no safe target, no throwaway convention -
that is a finding in itself: the surface cannot be vetted safely, and that is worth
saying before probing anyway.
