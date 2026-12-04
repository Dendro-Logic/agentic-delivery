# Phase 1: Plan and vet

Do not write production code until the plan clears these checks.

1. **Ground before proposing.** Check your team brain or grounding pack if one
   is available, then read the repository's `PLATFORM-CAPABILITIES.md`,
   relevant ADRs, and known gotchas. Confirm whether the capability already
   exists so you extend it instead of re-building a duplicate.
2. **Falsify assumptions against code.** Open the actual files you expect to
   touch. Verify function signatures, types, database schemas, and existing
   helpers rather than relying on memory or ticket descriptions.
3. **Weigh the change size.** Aim for under 300 production lines along one
   reviewable seam. If the task naturally spans multiple independent features,
   split it with `refine-unit` before coding.
4. **Agree acceptance tests up front.** List the concrete behaviours the change
   must prove - including at least one end-to-end user-visible outcome - and
   note any ambiguous product decision to confirm with the owner first.
5. **Record the plan** in your running implementation notes (see
   [implementation-notes.md](implementation-notes.md)) before moving to Phase 2.
