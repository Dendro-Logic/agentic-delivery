# 03. Level 3: Institutional memory, parallel ledgers, and the Yard

Once several engineers or autonomous agents open concurrent pull requests - or work spans dozens of repositories - single-session tooling hits three hard ceilings. Level 3 addresses all three.

## 1. Institutional memory and Grounding Packs

Static repo markdown works inside one repository. Across a multi-repo estate, an agent editing a frontend or BFF needs to know the API contract, schema constraints, and recent gotchas of sibling services it has never opened.

A **Team Brain** solves this by indexing ADRs, gotchas, repo maps (endpoints, schemas, dependencies), and session history, then serving a deterministic **Grounding Pack** before planning starts. Two properties keep memory healthy over time:
- **Relevancy decay** lets old working logs fade naturally so stale context stops crowding out current truth.
- **Pinned ADRs and explicit superseding** keep firm architectural decisions authoritative until deliberately replaced with a pointer to the newer record.

Related articles:
- [Grounding Packs: deterministic context for agents](https://dendro-logic.com/engineering/grounding-packs-deterministic-context-for-agents-what-they-do-not-know-to-look-for-2/)
- [Resumption-first memory design rules](https://dendro-logic.com/engineering/resumption-first-memory-design-rules-for-agentic-systems/)

## 2. Conflict-free parallel repo state

If five parallel branches all append a line to `IMPLEMENTATION-STATUS.md` or `PLATFORM-CAPABILITIES.md`, every merge dirties the other four pull requests and blocks auto-merge.

The fix in `level-3-parallel-scale/` is simple and mechanical:
- Freeze the historical shared index files.
- Every shipped unit adds **one new file** under `_planning/status/units/<yyyy-mm-dd>-<slug>.md` and **one capability row** under `_planning/capabilities/<module>/<yyyy-mm-dd>-<slug>.md`.
- `scripts/build-ledger.mjs` and `scripts/build-capabilities.mjs` assemble the live views on demand without committing generated output.
- `scripts/check-ledger-layout.mjs` runs in CI and rejects any pull request that appends directly to the frozen shared files.
- `hooks/ledger-guard.py` runs as a fail-open, block-once Stop hook reminding sessions that edited product code to add their unit file before finishing.

## 3. The Drawing Office and the Yard

At higher throughput, separate planning from execution (`level-3-parallel-scale/architecture/parallel-fanout-blueprint.md`):
- **The Drawing Office (read-only frontier planner)** reads the Grounding Pack, falsifies assumptions, and writes the unit blueprint plus failing acceptance tests.
- **The Yard (parallel headless builders)** executes each unit in an isolated git worktree without permission to modify the acceptance tests, routed to the cheapest model tier that can safely deliver it (local model for bounded pure logic, frontier model for complex surfaces).
- **Human risk gates** stay fixed on three moments: answering business questions, approving high-risk changes (billing, permissions, security, migrations), and flipping customer release flags.

Related articles:
- [The Drawing Office and the Yard](https://dendro-logic.com/engineering/the-drawing-office-and-the-yard-model-routing-headless-agents-and-the-handoffs-between/)
- [Closing the loop to full autonomy](https://dendro-logic.com/engineering/closing-the-loop-to-full-autonomy-gated-build-loops-and-the-ceremony-of-merge/)
- [454 pull requests in twelve days](https://dendro-logic.com/engineering/454-pull-requests-in-twelve-days/)
