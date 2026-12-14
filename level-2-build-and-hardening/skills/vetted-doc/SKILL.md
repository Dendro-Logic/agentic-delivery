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

**Why this gate exists:** a decisions document and a changelog both asked two
partners how to split a price into platform and service lines. That split had
been built, live and invoiced for three weeks. The same documents called a
feature "off for customers" two weeks after it went on for everyone. Both errors
came from questions carried forward from an older list and from decision files
nobody closed.

## Contract

No document clears this gate until:
1. Every checkable claim is logged in a paired vet table (`<doc>-vet.md`) with a
   primary-source citation and verdict.
2. Every claim is verified against the strongest available source (live config >
   merged git history > current decision records > recipient's recent messages >
   session recall > another document in the same set > relayed summaries, the
   last three being leads only and never proof).
3. The document is rewritten in the sender's voice for its reader, with no
   number or claim changed, and the vet table records a dated
   `VOICE CHECK: PASS` line naming the voice guide and reader card read.
4. An **independent second context** (a fresh subagent or different model that
   did not draft the document) re-proves every line, confirms the voice, and
   records a dated `INDEPENDENT CHECK: PASS` line in the vet table.
5. Any older note, plan, or decision file discovered to be stale is marked
   `SUPERSEDED <YYYY-MM-DD> by <newer source>` in place so future sessions do
   not recycle the same error.

A send gate refuses the document unless the last `VOICE CHECK:` and last
`INDEPENDENT CHECK:` lines are dated PASS lines and the vet table is newer than
the document. Re-saving the vet table without a re-check is faking the gate.

## The ten steps

1. **Refresh before drafting** - read the latest messages from the recipient
   (they may have just answered), the last document actually sent and what it
   covered, open decision records, and current live state before writing a
   word. Memory notes can be weeks stale.
2. **Draft for the reader** - use the reader's domain vocabulary and on-screen
   labels, not internal repo or ticket jargon.
3. **Build the claim inventory** - list every checkable statement in
   `<doc>-vet.md` using the table format below. Claim kinds: `shipped`, `live`,
   `number`, `quote`, `open`, `how-to`, `plan`. Every sentence a reader could
   act on is a claim.
   - **Set mode**, for documents that leave together (a pack of sheets, a
     release note and its FAQ): keep one claim register for the set,
     `<set>-register.md`, with one row per fact listing every document and
     wording it appears in. Assign facts to vetters, never whole documents, so
     each fact is proved once. Each document still keeps its own `<doc>-vet.md`
     listing the register rows it uses and holding its own check lines, so the
     send gate reads it as before. Two documents stating one fact differently is
     a finding against the documents, not a conflict between vetters. In two
     passes over one set, assigning by document had 72 facts vetted two to four
     times and 24 came back with conflicting verdicts or values. Assigning by
     fact, none was vetted twice.
   - **Derived numbers** (a count, rate or range): write the definition once in
     a shared-facts section of the register (scope, time window, filter or
     detector, denominator) and derive it once. A copy that differs fails
     unless it states its own definition.
4. **Prove each claim** - stronger sources beat weaker ones when they disagree:
   live system read-only (config, flag state, deployed version, never client
   content), then merged code and its history, then decision records (check
   their status is current), then the person's own messages (quote the id or
   date), then memory and session recall, then another document in the same
   set or its claim list, then relayed summaries written while drafting. A
   document or its claim list is never evidence for itself.
   - `open`: prove it is still undecided (not built, not answered, not closed).
     If it was asked before, say so.
   - `live`: name the environment and audience, verified from flag/release state
     rather than "it merged".
   - `how-to`: confirm the data, flag, and route actually work for that user.
   - `number`: trace it to the code or record that holds it, including what it
     scales with. For a derived number, a real record behind it is not enough:
     write its definition as step 3 says, because two checkers tracing real
     records with different filters get different answers.
   - condensed from another document (a summary, a sheet, a TLDR): split the
     check. One check asks whether it says what its source says, qualifiers
     included. Another asks whether the source is true. A dropped qualifier, a
     misquote or an inference the source does not make is a FAIL.
   - `accounts / third parties / decisions / tickets / people / status`: code
     only shows configuration, so it cannot prove "X has no account" or "nobody
     has started Y". Search team memory and the tracker first, look for an
     existing ticket covering each proposed item, and cite the memory ref or
     ticket. Give the independent checker the same instruction. A plan once
     passed four code-only check rounds and still told a partner to open a
     third-party account they had held for two months, with the work already in an
     open ticket.
5. **Voice pass** - the document goes out under the sender's name, so it has to
   sound like them. Facts that pass but read stiff still fail. Read the sender's
   voice guide live, never from memory, and the reader's profile card (role,
   what they already know, how the sender talks to them). No card means say so
   in the vet table, not guess. Rewrite wording, order and tone only: every
   number, name, date and claim stays as proven. Strip stock phrasing, forced
   threes, generic closers and metaphor nouns, run the house-style lint, then
   log `VOICE CHECK: PASS <YYYY-MM-DD> <sources read>`.
6. **Independent check** - hand the draft, `<doc>-vet.md`, the voice guide and
   the reader card to a fresh context. It re-proves every claim, lists anything
   wrong, stale, unproven or already settled with the exact fix, and confirms
   the draft reads as the sender to that reader and the voice edit changed no
   number or claim. Self-review is not the gate: the writer always believes
   their own carry-forwards. Before it starts, the checker confirms every file
   it was handed exists on disk and reads a frozen copy of any shared data
   file, never re-running the script that writes one, because a re-run
   mid-check changes what another checker reads. Tell it which sources it can
   reach and give it at least the access the first vetter had. A claim left
   UNPROVEN only for lack of access says so in its verdict. When an edit after
   the check only fixes lines the check flagged and adds no claim, re-check
   just the diff against the signed vet table. The checker, not the writer,
   confirms no new claim came in and logs `INDEPENDENT CHECK: PASS <date> <who>
   diff re-check`. The gate cannot tell the two apart, so this rests on the
   checker. A new claim means the full re-check.
7. **Fix the document and supersede stale sources** - delete anything unproven,
   move settled questions into an "already answered" note or drop them, and
   mark stale source records
   `SUPERSEDED <YYYY-MM-DD> by <newer source>: <what is true now>` in place,
   keeping the old text and setting the record's status to decided or
   superseded where it has one. A document already sent gets a correction note
   to the recipient instead. Any edit re-triggers steps 5 and 6 (a diff
   re-check is enough when no claim is added, see step 6).
8. **Reader pass** - check for unexplained internal terms, a "we" that excludes
   the reader, lines that only make sense to the builder, or confidential data
   that should not leave the team. Any change goes back through steps 5 and 6
   (a diff re-check is enough when no claim is added). Do it per document, as each will travel on its own: "this folder's
   documents" only reads as a leak once a sheet is read alone. For a set, write
   each set-wide rule as a grep over every document and record the command and
   its result in the register.
9. **Render and inspect** - if exporting to PDF/HTML/DOCX, render every page and
   visually inspect for empty pages, stranded headings and dropped sections.
   Keep the source and its vet table beside the export with the same stem. For
   fixed pages, check mechanically first: measure the gap between the last
   element and the footer on every page (content can run into the footer while
   the page count stays right) and compare the export's words with the
   source's. Then look for what a measure cannot see. For a
   web page, screenshot it at phone width (412px) and at desktop width and read
   every screenshot, with each diagram, chart and image in its own screenshot.
   Text must be legible against its fill, labels must be whole, and no chart
   may need zooming. Counting
   rendered charts is not a look, and the independent checker reads the source,
   so it cannot catch this. Log `VISUAL CHECK: PASS <YYYY-MM-DD> <widths>`.
10. **Final inbox check and send log** - confirm no new reply arrived since step
    1 (if one did, go back to step 4 for the lines it touches, then steps 5 and
    6), then record what was sent so the next update diffs cleanly, and keep
    the vet table with the document.

## Output format

Deliver two artefacts:
1. The clean document (`<doc>.md` or rendered export).
2. The paired vet table (`<doc>-vet.md`) containing:

```markdown
| # | Section | Claim | Kind | Evidence | Verdict |
|---|---|---|---|---|---|
| 1 | Summary | Feature X is live in UAT | live | release v1.4.2 + flag config | PASS |

VOICE CHECK: PASS <YYYY-MM-DD> <voice guide sections> + <reader card>
INDEPENDENT CHECK: PASS <YYYY-MM-DD> <reviewer context>
VISUAL CHECK: PASS <YYYY-MM-DD> <widths>
```

Plus a one-paragraph handoff summary stating how many claims were checked, what
was removed or corrected, and any unproven items requiring a human call. Never
describe a document as checked unless steps 4, 5 and 6 ran. Each vet table
belongs to one document. A shared `vet.md` for a folder of documents
does not pass the gate. In set mode, `<set>-register.md` sits beside the
per-document vet tables, never in place of them.

## Anti-patterns

- Relying on session memory or a previous draft's open-questions list as proof.
- Treating another document in the set as proof rather than a lead.
- Assigning whole documents to vetters when the documents share facts.
- Proving accounts, tickets or status from code alone.
- Letting the same agent context that drafted the document sign off the independent check.
- Passing the facts while the document reads stiff to its reader.
- Editing the document after `INDEPENDENT CHECK: PASS` without re-running the check.
- Counting rendered charts instead of looking at each one at phone width.
- Fixing a stale claim in the outgoing document while leaving the stale source note untouched.

## Tools used

- Git history, read-only environment/config inspection, issue tracker, and team memory tools for primary-source verification.
- The sender's voice guide and reader profile cards for the voice pass.
- A renderer or browser for page and phone-width screenshots.
- Fresh subagent or external model review for the independent check.

## Credits

Set mode, derived-number definitions, the two lowest source ranks, the split
check for condensed documents, the mechanical render checks, the diff re-check,
the per-document reader pass and the checker's file, frozen-data and access
rules came from Cyrille's review of two vetting passes over one set of
documents (14 Dec 2026).
