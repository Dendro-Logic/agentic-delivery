# 00. Overview: why rules and gates beat prompting

Most engineering scepticism about AI coding tools was earned honestly. A vanilla agent session starts blank, guesses at internal conventions, repeats a gotcha the team solved three months ago, weakens a test until it goes green, and reports "done" without ever opening the app.

Swapping one frontier model for another rarely fixes those failure modes. What fixes them is the **engineering discipline around the model**: grounded context before planning, deterministic gates that run in code rather than prose, independent second-context review, and real-flow verification.

## Markdown that steers an agent is code

Instruction files (`CLAUDE.md`, `AGENTS.md`, `.mdc`), skills (`SKILL.md`), hooks, and local scripts are not passive documentation. They are parsed, loaded into context at defined moments, and executed by the harness. When you treat them as prose, they go stale and contradict each other. When you treat them as code - versioned, tested with evals, checked for drift, and backed by deterministic scripts - agent behaviour becomes repeatable across people and repositories.

## The brain underneath

The skills and gates in this repository run on their own, but in my own work they sit on top of a specialised brain (the Team Brain in chapter 03) that every session searches before it reads code, plans or answers. What it covers:

- **Repo maps and matrices:** a deterministic scan of each repository's endpoints, schemas, modules and dependencies.
- **Integration contracts:** what each service calls and what calls it. A change arrives with what depends on it already listed, and drift between two sides of a contract is flagged.
- **A glossary:** the product's own terms. An undefined word in a brief becomes an open question.
- **Tables of contents and freshness:** contents pages are maintained automatically, notes are dated so staleness is visible, working logs fade with age, and pinned decisions stay in force until a newer one explicitly supersedes them.
- **A session trickle:** every turn is written back while the session runs, so decisions and gotchas are captured within minutes.
- **Auto context and resumption cards:** a session that starts, resumes or compacts is handed the project overview, recent work, its goal and where it left off.

Brain-first retrieval is what lets me open any session and say "get up to speed with X", and it is what makes long-running tasks and deep work in established codebases possible. Before a builder starts, the brain assembles a grounding pack listing the integrations the work touches, and discovery checks the requirements for gaps against the product's goals. Measured against a vanilla run on one real unit, the grounding pack cut the builder's searching by 38% and its wall-clock time by 26% at the same quality ([Grounding Packs](https://dendro-logic.com/engineering/grounding-packs-deterministic-context-for-agents-what-they-do-not-know-to-look-for-2/)).

The skills treat a brain as optional and fall back to reading the repository directly, which is a good place to start. The brain itself is a private, self-hosted service and is not in this repository. [Chapter 03](03-level-3-parallel-scale.md) covers where it fits, and the design is written up in [Grounding Packs](https://dendro-logic.com/engineering/grounding-packs-deterministic-context-for-agents-what-they-do-not-know-to-look-for-2/), [Resumption-first memory](https://dendro-logic.com/engineering/resumption-first-memory-design-rules-for-agentic-systems/) and [Surviving Claude compaction](https://dendro-logic.com/engineering/surviving-claude-compaction-session-continuity/).

## Three depths of adoption

You do not need an autonomous fleet to get real value. Adopt one level, measure the shift, and move up only when you feel the next bottleneck:

1. **Level 1 - Repo hygiene and deterministic gates (1 hour):** Stop agents bloating diffs, narrating obvious code in comments, or shipping tests that never failed.
2. **Level 2 - Gated build and hardening loop (1 day):** Standardise refinement, test-first implementation, independent cross-model review, deployed browser verification, adversarial shakedown, and evidence-backed external docs.
3. **Level 3 - Parallel scale and institutional memory (multi-repo / team scale):** Keep parallel agents from colliding on shared status files or re-inventing existing features, split planning from building, and ground every session in shared institutional memory.

## Rooted in proven engineering, not AI hype

None of the discipline behind this blueprint was invented for LLMs. It wires decades of proven software engineering practice into executable agent rules and checks:

- **Test-Driven Development (Kent Beck)** - red-green-refactor made mechanical with `prove-red.mjs` and frozen acceptance tests.
- **Domain-Driven Design (Eric Evans, Vaughn Vernon)** - explicit bounded contexts, ubiquitous language, and team-scoped knowledge instead of dumping an entire organisation's history into one prompt.
- **Working Effectively with Legacy Code (Michael Feathers)** - seams and characterisation tests across 70+ repo legacy estates.
- **Continuous Delivery and DORA (Jez Humble, David Farley, Nicole Forsgren, Gene Kim)** - small batches, trunk-based discipline, automated gates, and measuring before and after on real delivery metrics rather than PR vanity counts.
- **A Philosophy of Software Design (John Ousterhout)** - boring, deep modules over shallow speculative wrappers (`write-it-boring.md`).

We arrived at this core delivery spine independently from real production failures. Seeing strong practitioners such as **Matt Pocock (`aihero.dev` / `mattpocock/skills`)** and **Daniel Meppiel (*Agentic SDLC Handbook*)** independently converge on the same fundamentals - interrogating specs before coding, whole vertical features, honest TDD, and treating agent markdown as executable code - confirms the shape of the craft.

Where this blueprint diverges and goes further is the territory forced by **multi-repo legacy estates, teams, parallel PRs, and real client delivery**:

1. **Institutional memory and Grounding Packs** - giving agents cross-repo contracts, pinned ADRs, and past gotchas they did not know to search for before planning.
2. **Verification past "tests pass"** - mandatory independent second-context review, live deployed browser walks, and the 8-dimension `shakedown` campaign hunting fabricated UI panels and unwired code.
3. **Skills tested like software** - `routing-eval.jsonl` trigger fixtures, explicit output contracts, capability indirection, and drift-checked linking.
4. **Conflict-free parallel repo mechanics** - frozen shared indexes replaced by one-file-per-unit ledgers and capability rows guarded in CI.
5. **Planner/builder separation and model-tier routing** - read-only frontier planners writing acceptance tests that headless builders cannot edit, routed to the cheapest tier that can safely execute.
6. **Non-code evidence gates** - `vetted-doc` proving external release notes, proposals, and decision registers line-by-line before anyone acts on them.

Read the full narrative and empirical write-ups at [dendro-logic.com/methodology/](https://dendro-logic.com/methodology/).
