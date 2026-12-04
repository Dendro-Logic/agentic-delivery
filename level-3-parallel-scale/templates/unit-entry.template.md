---
date: 2026-12-04
unit: feat-invoice-csv-export
summary: Added streaming CSV export endpoint for org-scoped invoices with saved Playwright E2E test.
---

## Evidence
- PR / commit: `<link or sha>`
- Gates: `comment-gate` clean, `diff-budget` 142 prod / 168 test lines, `prove-red` 2/2 RED on base.
- Independent review: passed (0 medium+ findings).
- Browser verification: walked `/billing/invoices` export button in staging, verified downloaded CSV rows match tenant scope.
