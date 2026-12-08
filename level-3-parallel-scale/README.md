# Level 3: Parallel scale and repo-level memory

Adopt this layer once multiple engineers or autonomous agents open concurrent pull requests on the same repository or across a multi-repo estate.

## What is here

- `templates/PLATFORM-CAPABILITIES.md` - frozen baseline index of what the product already does, stopping agents from re-proposing or re-building existing features.
- `templates/unit-entry.template.md` and `templates/capability-row.template.md` - one-file-per-unit format so parallel branches never merge-conflict on shared tracking docs.
- `scripts/build-ledger.mjs` - renders the latest shipped units from `_planning/status/units/`.
- `scripts/build-capabilities.mjs` - assembles the frozen capabilities index plus per-module row files.
- `scripts/check-ledger-layout.mjs` - CI guard that validates frontmatter/naming and fails a PR that appends directly to frozen shared files.
- `hooks/ledger-guard.py` - fail-open, block-once Stop hook that reminds an agent to record a unit entry when it edited substantive code.
- `architecture/parallel-fanout-blueprint.md` - short architecture overview of the Drawing Office (read-only planner) and Yard (model-routed parallel builders), and where institutional memory feeds them. The Team Brain and the Yard dispatcher are private, self-hosted services and are not included.

## Quickstart

Bootstrap Level 1 and Level 3 together in one command (non-destructive):

```bash
python install.py init --repo /path/to/your-repo --level 3 --with-ci
```

Add npm scripts in your repository's `package.json`:

```json
{
  "scripts": {
    "ledger": "node scripts/build-ledger.mjs",
    "capabilities": "node scripts/build-capabilities.mjs",
    "check:ledger": "node scripts/check-ledger-layout.mjs --base origin/main"
  }
}
```

Register `.claude/hooks/ledger-guard.py` as a Claude Code `Stop` hook in `.claude/settings.json` (override watched source prefixes with `LEDGER_GUARD_PATHS`, comma-separated). Use `python3` on macOS/Linux, or `python` on Windows where `python3` often points to the Microsoft Store stub:

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "python3 .claude/hooks/ledger-guard.py"
          }
        ]
      }
    ]
  }
}
```
