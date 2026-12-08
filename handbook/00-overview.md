# 00. Overview: why rules and gates beat prompting

Most engineering scepticism about AI coding tools was earned honestly. A vanilla agent session starts blank, guesses at internal conventions, repeats a gotcha the team solved three months ago, weakens a test until it goes green, and reports "done" without ever opening the app.

Swapping one frontier model for another rarely fixes those failure modes. What fixes them is the **engineering discipline around the model**: grounded context before planning, deterministic gates that run in code rather than prose, independent second-context review, and real-flow verification.

## Markdown that steers an agent is code

Instruction files (`CLAUDE.md`, `AGENTS.md`, `.mdc`), skills (`SKILL.md`), hooks, and local scripts are not passive documentation. They are parsed, loaded into context at defined moments, and executed by the harness. When you treat them as prose, they go stale and contradict each other. When you treat them as code - versioned, tested with evals, checked for drift, and backed by deterministic scripts - agent behaviour becomes repeatable across people and repositories.

## The brain underneath

The skills and gates in this repository run on their own, but in my own work they sit on top of a specialised brain that every session searches before it reads code, plans or answers. It holds:

- **Repo maps and matrices** built by a deterministic scan of each repository: endpoints, schemas, modules and dependencies.
- **Integration contracts**: what each service calls and what calls it, so a change arrives with its blast radius listed and contract drift raises an alarm.
- **A glossary** of the product's own terms, so a brief that uses an undefined word becomes an open question.
- **Tables of contents and freshness checks**: working notes fade with age, pinned decisions stay in force until a newer one replaces them, and stale facts are retired.
- **A session trickle** that writes every turn back as the session runs, so decisions and gotchas are captured when they are made.
- **Auto context and resumption cards**, so a session that starts, resumes or compacts is handed the project overview, recent work, its goal and where it left off.

Brain-first retrieval is what lets me open any session and say "get up to speed with X". It is what makes long-running tasks and deep work in established codebases possible: discovery builds a context pack for each piece of work, maps the integrations it touches and finds the gaps in the requirements before a builder starts. Measured on a real unit, the pack cut the builder's searching by 38% at the same quality ([Grounding Packs](https://dendro-logic.com/engineering/grounding-packs-deterministic-context-for-agents-what-they-do-not-know-to-look-for-2/)).

The skills treat a brain as optional and fall back to reading the repository directly, which is a good place to start. The brain itself is published as an architecture blueprint in [`parallel-fanout-blueprint.md`](../level-3-parallel-scale/architecture/parallel-fanout-blueprint.md), and [chapter 03](03-level-3-parallel-scale.md) covers it in more depth.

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
