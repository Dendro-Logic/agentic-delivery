import json
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
HOOK = REPO_ROOT / "level-3-parallel-scale" / "hooks" / "ledger-guard.py"


def run_hook(payload: dict) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(HOOK)],
        input=json.dumps(payload),
        text=True,
        capture_output=True,
        check=False,
    )


def write_transcript(path: Path, edits: list[str]) -> Path:
    rows = [
        {"type": "tool_use", "name": "Edit", "input": {"file_path": p}}
        for p in edits
    ]
    event = {"message": {"content": rows}}
    path.write_text(json.dumps(event) + "\n", encoding="utf-8")
    return path


def test_blocks_once_when_code_edited_without_ledger(tmp_path: Path) -> None:
    transcript = write_transcript(tmp_path / "t.jsonl", ["repo/src/pricing.mjs"])
    res = run_hook({"transcript_path": str(transcript), "stop_hook_active": False})
    assert res.returncode == 0
    decision = json.loads(res.stdout)
    assert decision["decision"] == "block"
    assert "pricing.mjs" in decision["reason"]


def test_allows_when_unit_ledger_file_was_written(tmp_path: Path) -> None:
    transcript = write_transcript(
        tmp_path / "t.jsonl",
        ["repo/src/pricing.mjs", "repo/_planning/status/units/2026-12-04-pricing.md"],
    )
    res = run_hook({"transcript_path": str(transcript), "stop_hook_active": False})
    assert res.returncode == 0
    assert res.stdout.strip() == ""


def test_does_not_loop_when_stop_hook_active(tmp_path: Path) -> None:
    transcript = write_transcript(tmp_path / "t.jsonl", ["repo/src/pricing.mjs"])
    res = run_hook({"transcript_path": str(transcript), "stop_hook_active": True})
    assert res.returncode == 0
    assert res.stdout.strip() == ""


def test_fails_open_on_missing_or_bad_input() -> None:
    res = subprocess.run([sys.executable, str(HOOK)], input="not-json", text=True, capture_output=True, check=False)
    assert res.returncode == 0
    assert res.stdout.strip() == ""
