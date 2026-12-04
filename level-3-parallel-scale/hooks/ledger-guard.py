"""Stop hook: keep the per-unit build ledger honest without trapping sessions.

If a session edits substantive product code (configurable via LEDGER_GUARD_PATHS,
defaulting to src/, migrations/, services/) but never writes a ledger entry under
_planning/status/, block the stop ONCE. On the second stop (`stop_hook_active`),
always allow the session to finish so pure investigations or reverts never loop.

Fail-open everywhere: any parsing or IO error exits 0.
"""

import json
import os
import re
import sys

DEFAULT_SUBSTANTIVE = ("/src/", "src/", "migrations/", "/services/", "services/")
LEDGER_DIR = "_planning/status/"
EDIT_TOOLS = {"Edit", "Write", "MultiEdit", "NotebookEdit"}
SHELL_TOOLS = {"Bash", "PowerShell"}
SHELL_WRITE = re.compile(r">>|>\s|\btee\b|\bsed\s+-i\b|python\s*-\s*<<|cat\s*>", re.IGNORECASE)
PATHISH = re.compile(r"[\w./\\-]+")
HEREDOC = re.compile(r"<<-?\s*['\"]?(\w+)['\"]?[^\n]*\n.*?^\s*\1\s*$", re.DOTALL | re.MULTILINE)
WRITE_TARGET = re.compile(
    r"(?:(?<![0-9&])>>?|\btee(?:\s+-a)?|\bsed\s+-i(?:\s+'[^']*'|\s+\"[^\"]*\")?)\s+[\"']?([\w./\\:-]+)",
    re.IGNORECASE,
)


def substantive_prefixes() -> tuple[str, ...]:
    raw = os.environ.get("LEDGER_GUARD_PATHS", "").strip()
    if not raw:
        return DEFAULT_SUBSTANTIVE
    return tuple(part.strip() for part in raw.split(",") if part.strip())


def shell_write_targets(cmd: str) -> list[str]:
    return [t for t in WRITE_TARGET.findall(HEREDOC.sub("", cmd)) if not t.startswith("/dev/")]


def _parse_json_line(line: str) -> dict | None:
    try:
        parsed = json.loads(line)
    except (json.JSONDecodeError, ValueError):
        return None
    return parsed if isinstance(parsed, dict) else None


def evaluate_transcript(transcript_path: str, prefixes: tuple[str, ...] = DEFAULT_SUBSTANTIVE) -> dict | None:
    if not transcript_path or not os.path.exists(transcript_path):
        return None

    code_files: set[str] = set()
    ledger_touched = False

    with open(transcript_path, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            ev = _parse_json_line(line)
            if ev is None:
                continue
            msg = ev.get("message") if isinstance(ev.get("message"), dict) else ev
            content = msg.get("content") if isinstance(msg, dict) else None
            if not isinstance(content, list):
                continue
            for block in content:
                if not isinstance(block, dict) or block.get("type") != "tool_use":
                    continue
                name = block.get("name")
                paths: list[str] = []
                if name in EDIT_TOOLS:
                    paths = [((block.get("input") or {}).get("file_path") or "")]
                elif name in SHELL_TOOLS:
                    cmd = (block.get("input") or {}).get("command") or ""
                    paths = shell_write_targets(cmd)
                    if SHELL_WRITE.search(cmd):
                        paths += [
                            p for p in PATHISH.findall(cmd) if LEDGER_DIR in p.replace("\\", "/").lower()
                        ]
                for raw in paths:
                    fp = raw.replace("\\", "/")
                    if not fp:
                        continue
                    if LEDGER_DIR in fp.lower():
                        ledger_touched = True
                    elif any(seg in fp for seg in prefixes):
                        code_files.add(fp)

    if code_files and not ledger_touched:
        sample = sorted(os.path.basename(p) for p in code_files)
        shown = ", ".join(sample[:4]) + (f" (+{len(sample) - 4} more)" if len(sample) > 4 else "")
        return {
            "decision": "block",
            "reason": (
                f"Build ledger not updated. This session edited {len(code_files)} "
                f"product code file(s) [{shown}] without adding a unit file under "
                f"{LEDGER_DIR}units/<yyyy-mm-dd>-<slug>.md. Add the unit entry with evidence, "
                "or state briefly why this session shipped no trackable work and stop again."
            ),
        }
    return None


def main() -> None:
    try:
        data = json.load(sys.stdin)
    except (json.JSONDecodeError, OSError, ValueError):
        sys.exit(0)

    if not isinstance(data, dict) or data.get("stop_hook_active"):
        sys.exit(0)

    try:
        decision = evaluate_transcript(data.get("transcript_path") or "", substantive_prefixes())
    except (OSError, ValueError):
        sys.exit(0)

    if decision:
        print(json.dumps(decision))
    sys.exit(0)


if __name__ == "__main__":
    main()
