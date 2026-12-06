# Phase 2: Implement test-first

1. **Start with failing tests.** For bug fixes and new behaviour, write the
   public-interface test first and watch it fail for the right reason.
2. **Test real shapes, not invented mocks.** Code that parses external API,
   webhook, or model output must be tested against a recorded real sample.
3. **Write it boring.** Follow the patterns already in the repository (see your
   repo's copy of `write-it-boring.md`). Reuse existing helpers rather than
   creating near-duplicates. No speculative wrappers, boolean flag parameters,
   or silent `catch` blocks that hide real failures.
4. **Keep commits clean and local.** Commit logical checkpoints locally as you
   go. Do not push every commit to CI - batch pushes once local gates pass.
5. **Prove red.** Run `<path-to-gates>/prove-red.mjs` (from your repo's
   `scripts/agent-gates/` folder or blueprint checkout) against your merge base to confirm
   every new or changed test actually fails when your production edits are
   reverted.
