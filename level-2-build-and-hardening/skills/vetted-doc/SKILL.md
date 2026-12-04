---
name: vetted-doc
description: >-
  Evidence gate for any external or decision-driving document - changelogs,
  release notes, proposals, decision registers, status updates, or briefs for
  clients, partners, or leadership. Proves every checkable claim against live
  state, merged code, or primary records, and requires an independent
  second-context check before the document is sent. Fires on "vet this doc",
  "prove every line", "draft a changelog", "decisions doc", "release notes", or
  "check this before I send it".
---

# Vetted document - prove every line before it leaves

Any document sent to a client, partner, or decision-maker must be current,
accurate, and verified. A single stale line costs more than a missing one: it
forces someone to re-decide a settled question, act on a feature that is not
live, or lose trust in the rest of the document.

**Why this gate exists:** Without a claim-by-claim check against live state and
merged git history, drafts silently recycle open questions from older notes -
asking stakeholders to decide pricing splits already shipped weeks ago or
describing live features as switched off.

## Contract

No document clears this gate until:
1. Every checkable claim is logged in a paired vet table (`<doc>-vet.md`) with a
   primary-source citation and verdict.
2. Every claim is verified against the strongest available source (live config >
   merged git history > current decision records > recipient's recent messages >
   session recall, which is a lead only and never proof).
3. An **independent second context** (a fresh subagent or different model that
   did not draft the document) re-proves every line and records a dated
   `INDEPENDENT CHECK: PASS` line in the vet table.
4. Any older note, plan, or decision file discovered to be stale is marked
   `SUPERSEDED <YYYY-MM-DD> by <newer source>` in place so future sessions do
   not recycle the same error.

## The ten steps

1. **Refresh before drafting** - read the latest messages from the recipient,
   the last document actually sent, open decision records, and current live
   state before writing a word.
2. **Draft for the reader** - use the reader's domain vocabulary and on-screen
   labels, not internal repo or ticket jargon.
3. **Build the claim inventory** - list every checkable statement in
   `<doc>-vet.md` using the table format below. Claim kinds: `shipped`, `live`,
   `number`, `quote`, `open`, `how-to`, `plan`.
4. **Prove each claim** -
   - `open`: prove it is still undecided (not built, not answered, not closed).
   - `live`: name the environment and audience, verified from flag/release state
     rather than "it merged".
   - `how-to`: confirm the data, flag, and route actually work for that user.
   - `number`: trace it to the exact code or source record.
   - `accounts / third parties / tickets`: code alone cannot prove whether an
     account or ticket exists, so check the tracker and team memory first.
5. **Voice and clarity pass** - tighten prose to plain language and the sender's
   house style without changing any verified number, date, or claim.
6. **Independent check** - hand the draft and `<doc>-vet.md` to a fresh context
   to re-prove every claim and confirm the voice edit introduced no drift.
7. **Fix the document and supersede stale sources** - delete anything unproven,
   move settled items out of open questions, and mark stale source docs
   `SUPERSEDED` in place. Any edit re-triggers steps 5 and 6.
8. **Reader pass** - check for unexplained internal terms, wrong audience
   framing, or confidential data that should not leave the team.
9. **Render and inspect** - if exporting to PDF/HTML/DOCX, render every page and
   visually inspect for dropped sections or broken formatting.
10. **Final inbox check and send log** - confirm no new reply arrived since step
    1, then record what was sent so the next update diffs cleanly.

## Output format

Deliver two artefacts:
1. The clean document (`<doc>.md` or rendered export).
2. The paired vet table (`<doc>-vet.md`) containing:

```markdown
| # | Section | Claim | Kind | Evidence | Verdict |
|---|---|---|---|---|---|
| 1 | Summary | Feature X is live in UAT | live | release v1.4.2 + flag config | PASS |

VOICE CHECK: PASS <YYYY-MM-DD>
INDEPENDENT CHECK: PASS <YYYY-MM-DD> <reviewer context>
```

Plus a one-paragraph handoff summary stating how many claims were checked, what
was removed or corrected, and any unproven items requiring a human call.

## Anti-patterns

- Relying on session memory or a previous draft's open-questions list as proof.
- Letting the same agent context that drafted the document sign off the independent check.
- Editing the document after `INDEPENDENT CHECK: PASS` without re-running the check.
- Fixing a stale claim in the outgoing document while leaving the stale source note untouched.

## Tools used

- Git history, read-only environment/config inspection, issue tracker, and team memory tools for primary-source verification.
- Fresh subagent or external model review for the independent check.
