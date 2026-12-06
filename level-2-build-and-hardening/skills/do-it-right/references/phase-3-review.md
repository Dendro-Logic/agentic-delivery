# Phase 3: Deterministic gates and independent review

Run the deterministic gates first so reviewer attention goes to design,
correctness, and security rather than style or comment noise.

## 1. Deterministic local gates
Run these from your repository's `scripts/agent-gates/` folder or your blueprint checkout (`<path-to-gates>`):
- **Diff size and test ratio:**
  `node <path-to-gates>/diff-budget.mjs --base origin/main`
- **Comment discipline:**
  `node <path-to-gates>/comment-gate.mjs --base origin/main --strict`
- **Failing-test proof:**
  `node <path-to-gates>/prove-red.mjs --base origin/main --cmd "<test cmd> {files}"`
- **Repo toolchain:** run type-check, lint, dead-code/unused-export checks, and
  focused tests.

## 2. Independent second-context review
Dispatch a **fresh subagent or different model** that did not write the code.
Give it:
- The diff against the merge base.
- The agreed acceptance criteria and relevant repo contracts/ADRs.
- Instructions to check: correctness, edge cases, tenant/authz boundaries,
  simplicity (flag unnecessary abstractions), and test honesty.

## 3. Resolve and fix the primitive
- Verify every finding against the real code before editing.
- Re-run the independent reviewer until zero medium-or-higher findings remain
  (or the owner records an explicit acceptance reason).
- If a finding reveals a recurring agent mistake, tighten the root rule, skill,
  or deterministic gate in the same loop so it cannot come back next session.
