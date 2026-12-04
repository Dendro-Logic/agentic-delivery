# The reality audit - four signatures of agent-built rot

The distinctive part of a shakedown. Generic QA hunts for broken code. Agent-built
apps fail differently: they accumulate things that *look* finished. An agent
optimises for "looks done", so its rot has a shape - impressive surfaces with
nothing real behind them, code that was built and never connected, two versions of
the same thing shipping side by side. This audit hunts each shape on purpose. It
runs as **P4** across the touched surface, but the questions in it also sharpen
every other phase.

Per component, ask the three questions a test never asks: **is it wired in, does it
use real data or invented data, is it a duplicate of something that already
works?** Those three map onto four named signatures.

## THEATRE - fabricated data

An impressive UI showing invented numbers. Hard-coded exposure formulas,
evenly-split "coverage", placeholder confidence scores presented as if they were
computed, a dollar figure that is really a constant. This is the highest-value
signature to catch, because it does the most damage: it shows a customer fabricated
numbers on their own data and looks completely finished doing it.

**How to hunt it.** Trace every displayed number back to its source. If the trail
ends at a literal, a hard-coded formula, an even split, or a default rather than a
real query or computation, it is theatre. Cross-check one value by hand against the
underlying data - if the panel says 8 and the data says 3, you have found it.

## DEAD - built but never wired in

A component, hook, endpoint, or module that nothing imports, renders, mounts, or
routes to. Often the more polished-looking of two versions - the agent built the
nice one, then wired the other. It passes review because it reads well in
isolation. It just is not connected to anything.

**How to hunt it.** For each component, grep for its importers and its render/route
sites. Zero real callers means dead. Watch for the pair pattern: a shiny unmounted
version and a plainer mounted one.

## DOUBLE - duplicate implementations

Two things that do the same job, one better than the other, both shipping. The
reader cannot tell which is authoritative, and the two will drift - a fix lands in
one and not the other. This is agent rot's default failure mode: an agent that did
not read first rebuilds what already exists rather than extending it.

**How to hunt it.** For each capability, ask "is this the only implementation?"
Search for sibling functions, parallel endpoints, near-duplicate components with
different names. Two code paths to the same outcome is a double even when both
work.

## RE-BUILT - re-proposed existing features

Net-new work that recreates something already present. Caught only by reading
before building (principle 1). The prevention is upstream: a search of the record
and the code before proposing anything. In the audit it shows up as a "new" feature
that duplicates an old capability under a new name.

**How to hunt it.** For anything that looks net-new on the surface, check the
record of what is done and the code for a prior version. If it exists, the correct
move was to extend it - flag the re-build.

## Consolidation - the one rule that matters here

When you find a DOUBLE or a DEAD-plus-live pair, you must collapse to one
authoritative implementation. The rule:

- **Consolidate towards the accurate version, never towards theatre.** The plainer
  implementation on real data beats the prettier one on fabricated data, every
  time. Do not keep the nice-looking fabricated panel because it looks better.
- **Delete dead code** rather than leaving it for someone to rediscover and re-wire
  by mistake.
- **One authoritative implementation per capability** when P4 exits. If two must
  coexist for a transition, say which is authoritative in the record and when the
  other dies.
- **A consolidation is a change like any other** - it goes through the P3 gate
  (independent review, real-flow verify). Deleting the wrong version silently is
  its own bug.

**EXIT of the audit** - one authoritative implementation per capability, and no
fabricated-data surface live on real users' data.
