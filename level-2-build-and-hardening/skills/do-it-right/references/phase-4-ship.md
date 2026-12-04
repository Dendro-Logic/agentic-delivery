# Phase 4: Verify, record, and ship

1. **Run the saved E2E suite.** Execute the committed end-to-end test and quote
   the exact command and passing output.
2. **Walk the deployed user flow.** Once the batch is deployed to the target
   environment, open it in a real browser and walk the exact path a user will
   take. Inspect the real resulting state (UI + persisted data). If access or
   environment constraints prevent the walk, state `NOT VERIFIED` explicitly.
3. **Update the project record in the same PR.** Add one per-unit ledger file
   under `_planning/status/units/<yyyy-mm-dd>-<slug>.md` and a capability row
   under `_planning/capabilities/<module>/<yyyy-mm-dd>-<slug>.md` (Level 3) so
   future sessions know what now exists without merge conflicts.
4. **Tear down isolated services.** Stop every local dev server, container
   stack, emulator, or tunnel started by your session. Leave shared services
   running.
5. **Hand over with evidence.** Present files changed, gate outputs, reviewer
   verdict, E2E/browser verification proof, and any follow-up suggestions.
