# Parallel scale architecture: institutional memory, the Drawing Office, and the Yard

When a team moves from one developer running one interactive session to multiple engineers and agents shipping in parallel across a multi-repo estate, three new failure modes appear:

1. **Agents plan blind to cross-repo reality** (sibling APIs, prior ADRs, recurring gotchas).
2. **Parallel branches collide on shared tracking files** (`IMPLEMENTATION-STATUS.md`, capability lists) and cancel each other's CI runs.
3. **Running frontier models on every job burns budget**, while letting a single model both write and judge its own tests hides real bugs.

## The four architectural layers

```text
  [1. Institutional Memory]  -->  Grounding Pack (contracts, blast radius, ADRs, gotchas)
             |
             v
  [2. The Drawing Office]    -->  Read-only frontier planner:
                                  falsifies claims, writes failing tests + unit blueprint
             |
             v
  [3. The Yard]              -->  Complexity + risk router:
                                  - Routine pure logic -> local / low-cost model
                                  - Standard feature   -> default builder in isolated worktree
                                  - Auth/billing/DB    -> waits for human "go"
                                  (Builder CANNOT modify the planner's acceptance tests)
             |
             v
  [4. Independent Gate]      -->  Deterministic gates (comment, diff, prove-red, ledger layout)
                                  + Different-model review (0 medium+ findings)
                                  + Auto-merge on green review + CI (optional removable human PR gate while a team builds confidence)
                                  + Deployed browser walk + per-unit ledger entry
```

## Key design principles

- **Grounding Packs before planning:** Hand the planner a deterministic factual brief (relevant files, cross-repo API contracts, pinned ADRs, recent gotchas) rather than hoping it searches for things it does not know exist.
- **Relevancy decay + pinned ADRs:** Ephemeral logs naturally lose retrieval weight over time so stale context stops poisoning sessions, while architectural decision records stay pinned until explicitly superseded.
- **Planner/builder separation:** Separating test authoring from implementation prevents an agent from weakening tests until its code passes.
- **Conflict-free state:** Every shipped unit writes ONE new file (`_planning/status/units/<date>-<slug>.md`) and ONE capability row (`_planning/capabilities/<module>/<date>-<slug>.md`), enforced by `check-ledger-layout.mjs` in CI. Parallel PRs never touch the same tracking file.
- **Human time on high-stakes moments:** Humans answer business questions, approve high-risk changes (billing, auth, migrations, security), and control customer release flags. Agents handle the repeatable legwork in between.
