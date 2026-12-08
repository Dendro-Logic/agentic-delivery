"""Public safety and house-style gate.

Fails CI if any tracked file leaks personal paths, private infrastructure,
or violates Dendro Logic's punctuation and prose conventions.
"""

import json
import re
import subprocess
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
PROSE_EXTS = {".md", ".mdc"}

EM_OR_EN_DASH = re.compile("[\u2014\u2013]")
MID_SENTENCE_SEMICOLON = re.compile(r"[A-Za-z0-9)][;][ \t]+[A-Za-z]")
PRIVATE_PATH_RE = re.compile(
    r"(?:(?<![A-Za-z0-9_.-])/(?:home|Users)/[^\s/\\`'\"<>()\[\]{},;:|]+"
    r"|[A-Za-z]:[/\\](?:Users|GIT)[/\\]"
    r"|\b(?:100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])|192\.168)\.\d{1,3}\.\d{1,3}\b"
    r"|\.[a-z0-9-]+\.ts\.net\b)",
    re.IGNORECASE,
)
BANNED_AI_PHRASES = re.compile(
    r"\b(?:delve|tapestry|testament|supercharge|game-changer|game-changing|"
    r"marks its own homework|grading its own homework|unlock value|world-class|"
    r"best-in-class|revolutionise|revolutionize|synergy|seamlessly|holistic|"
    r"robust|leverage|deep dives?|lens)\b",
    re.IGNORECASE,
)


def iter_repo_files() -> list[Path]:
    listed = subprocess.run(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
        cwd=REPO_ROOT,
        capture_output=True,
        check=True,
    ).stdout.decode("utf-8")
    paths = (REPO_ROOT / name for name in listed.split("\0") if name)
    return [path for path in paths if path.is_file()]


def strip_code(text: str) -> str:
    text = re.sub(r"```[\s\S]*?```", "", text)
    text = re.sub(r"`[^`\n]+`", "", text)
    return text


def test_no_private_paths_or_tailnet_addresses() -> None:
    hits: list[str] = []
    for path in iter_repo_files():
        if path.name == "test_public_hygiene.py":
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        for match in PRIVATE_PATH_RE.finditer(text):
            hits.append(f"{path.relative_to(REPO_ROOT).as_posix()}: {match.group(0)}")
    assert not hits, "Private paths or network addresses found:\n" + "\n".join(hits)


def test_prose_has_no_em_or_en_dashes() -> None:
    hits: list[str] = []
    for path in iter_repo_files():
        if path.suffix not in PROSE_EXTS:
            continue
        text = strip_code(path.read_text(encoding="utf-8"))
        for idx, line in enumerate(text.splitlines(), start=1):
            if EM_OR_EN_DASH.search(line):
                hits.append(f"{path.relative_to(REPO_ROOT).as_posix()}:{idx}: {line.strip()}")
    assert not hits, "Em-dash or en-dash found in prose:\n" + "\n".join(hits)


def test_prose_has_no_mid_sentence_semicolons() -> None:
    hits: list[str] = []
    for path in iter_repo_files():
        if path.suffix not in PROSE_EXTS:
            continue
        text = strip_code(path.read_text(encoding="utf-8"))
        for idx, line in enumerate(text.splitlines(), start=1):
            if MID_SENTENCE_SEMICOLON.search(line):
                hits.append(f"{path.relative_to(REPO_ROOT).as_posix()}:{idx}: {line.strip()}")
    assert not hits, "Mid-sentence semicolon found in prose:\n" + "\n".join(hits)


def test_prose_has_no_banned_ai_phrases() -> None:
    hits: list[str] = []
    for path in iter_repo_files():
        if path.suffix not in PROSE_EXTS:
            continue
        text = strip_code(path.read_text(encoding="utf-8"))
        for match in BANNED_AI_PHRASES.finditer(text):
            hits.append(f"{path.relative_to(REPO_ROOT).as_posix()}: {match.group(0)}")
    assert not hits, "Banned AI phrase found in prose:\n" + "\n".join(hits)


def test_claude_plugin_and_marketplace_manifests_stay_in_sync() -> None:
    marketplace = json.loads((REPO_ROOT / ".claude-plugin" / "marketplace.json").read_text(encoding="utf-8"))
    assert marketplace["name"] == "dendro-logic"
    plugins = marketplace["plugins"]
    assert len(plugins) == 1
    entry = plugins[0]
    plugin_root = (REPO_ROOT / entry["source"]).resolve()
    assert plugin_root.is_dir(), f"Missing plugin source directory: {entry['source']}"
    manifest = json.loads((plugin_root / ".claude-plugin" / "plugin.json").read_text(encoding="utf-8"))
    assert manifest["name"] == entry["name"]
    assert manifest["version"] == entry["version"]
    assert (plugin_root / ".claude-plugin" / "icon.png").is_file()
