<!-- capabilities-index: frozen, add new rows under _planning/capabilities/<module>/ -->
# Platform Capabilities Index

Check this index before proposing or building any feature. If a capability already exists, extend it rather than building a second copy.

New capability rows go in `_planning/capabilities/<module>/<yyyy-mm-dd>-<slug>.md` so parallel branches never merge-conflict on this file. Render the full view with `node scripts/build-capabilities.mjs`.

## Baseline capabilities
- **Authentication and tenant isolation**: Session auth and org-scoped row access checks across all API handlers.
- **Known-open (spec'd, do not re-pitch as novel)**: List agreed backlog specs here.
- **Deliberately not doing (off-moat)**: List features explicitly out of scope so agents stop suggesting them.
