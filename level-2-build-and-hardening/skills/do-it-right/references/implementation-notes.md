# Implementation notes

Keep one running scratchpad per active unit so session restarts or context
compaction never lose your plan, findings, or verification evidence.

## Rules
- Store the scratchpad in your gitignored scratch directory (for example
  `.scratch/<branch-slug>-notes.md`), **never** as loose untracked markdown
  files in the repository root.
- Update it at each phase transition (not retroactively at the end):
  1. Agreed plan, assumptions checked, and acceptance tests (Phase 1).
  2. Test runs and `prove-red` result (Phase 2).
  3. Gate outputs and independent review findings + resolutions (Phase 3).
  4. E2E suite output, live browser walk observations, and teardown confirmation
     (Phase 4).
- Delete or archive the scratchpad once the pull request merges and the
  permanent per-unit ledger file is committed.
