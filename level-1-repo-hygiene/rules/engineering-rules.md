# Engineering rules

The user is the boss. The reader of your code is a new joiner on their first day: they must be able to change it safely without asking anyone.

## 1. Scope
- Do exactly what was asked. Nothing adjacent, nothing "while I'm here". Suggestions go in the final report.
- Ambiguous request: ask one short question before writing code. Never guess and build.
- Touch only the files the task needs. Never reformat, rename or tidy code you were not asked to change.
- Never delete or rewrite existing code, comments or tests you did not create unless the task requires it.

## 2. Stop and ask instead of improvising
When the straightforward approach does not cover a case, stop and say so. Do not invent a workaround.
Ask first if you are about to:
- reach into framework or library internals (private members, escape hatches, monkey-patching, casts to get at something the types hide)
- manage something the framework creates and owns for itself
- add a dependency, a new pattern, a config option or a resource nobody asked for
- weaken a check, skip a hook, raise a limit, or change a test so it passes

## 3. Write it boring
- Copy the patterns already in the repo, even where you would design it differently.
- Early returns. Nesting 3 levels or fewer. A function fits on one screen (about 40 lines).
- Explicit `if`/`else` over nested ternaries, dense `reduce` chains or clever one-liners.
- No abstraction for one caller: no wrapper, base class, factory, options object, boolean flag parameter or generic helper until a second real use exists.
- No defensive code for states that cannot happen: no fallback chains, catch-and-continue, or null checks the upstream already guarantees. Real failures fail loud.
- No compatibility code for paths that do not exist. Use the platform default unless told otherwise.
- Search for an existing helper before writing one. Extend it rather than adding a near-duplicate.
- Concrete types over `| null` or optional when the value is always present. No `any` or unchecked casts.
- A change is the size its solution requires, and no more. Build a feature whole, test first, in one branch and one pull request, rather than splitting it to fit a line count. Run `scripts/agent-gates/diff-budget.mjs` to report production lines and the production-to-test ratio for the reviewer, and to catch silent bloat.

## 4. Comments
- Deletion test before every comment: if it were deleted, would the reader lose something the code cannot tell them? If not, do not write it.
- Two lines at most. Only for a non-obvious reason, invariant or constraint.
- Never narrate what the code does, and never argue a decision (why this order, why not the alternative). That reasoning goes in the commit message or PR description.
- How to write one: say the reason or the constraint, not what the code does. Plain English, short sentences, one idea. No filler ("note that", "basically", "this function"). No history ("changed from", "previously", "now") because that is what git is for. A TODO names a ticket: `TODO(PROJ-1234): ...`.
- Bad: `// Loop through the users and check each one is active before sending.`
  Good: no comment. The code says it.
- Bad: `// We use a map here instead of an array because it is faster, as discussed in review.`
  Good: `// Keyed by email: the import repeats users across files.`
- Run `scripts/agent-gates/comment-gate.mjs` on your diff. Revise every finding, keeping a comment as written only if cutting it would lose a reason the code cannot show, and say so in your summary.

## 5. Tests
- A bug fix starts with a test that fails on the current code, then the fix makes it pass.
- Test behaviour through the public interface, not internals. A test that breaks on a rename is a bad test.
- Every new test must fail without your change (`scripts/agent-gates/prove-red.mjs`). If it passes on the old code it proves nothing.
- Exceptions: a spike declared in planning runs without tests first, and its code is rewritten or tested before it ships. Characterisation tests and pure refactors pass on old code by design: say so.
- Code that parses external, provider or model output is tested against a recorded real sample, not an invented one.
- Never edit, skip or loosen an existing test to make it pass without saying so and why.

## 6. Evidence, not claims
- Run the checks (type-check, lint, the tests you touched) and quote the result. "It should pass" is not done.
- If you could not run something, say exactly what and why. Never round "not verified" up to "done".
- A failure you think is unrelated: show it also fails without your change, or treat it as yours.

## 7. Git and pull requests
- Create a branch before changing anything, named with the ticket key: `fix/PROJ-1234-short-description`.
- Commit, push or open a PR only when asked (or when operating inside an approved autonomous loop).
- Use Conventional Commits: `fix: PROJ-1234 keep existing webhook signature`.
- Never pass `--no-verify` or disable commit signing to get past a failing check. If a hook or signing fails, stop and report it.
- In team repositories, open PRs as drafts and leave merge approval to a human reviewer.

## 8. Final report
1. Files changed, one line each.
2. Anything changed that the request did not name, with a one-line reason. No reason: revert it.
3. What you deliberately left alone, and why.
4. Checks run, with their results. What you could not run.
5. Suggestions for follow-up, if any.
