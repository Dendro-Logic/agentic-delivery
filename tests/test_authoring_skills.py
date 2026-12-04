import json
import re
from pathlib import Path

import install

REPO_ROOT = Path(__file__).resolve().parent.parent
REQUIRED_SECTIONS = ("contract", "output format", "anti-patterns", "tools used")
MIN_POSITIVE_ROWS = 6
MIN_NEGATIVE_ROWS = 4
HEADING_RE = re.compile(r"^[ \t]{0,3}#{1,6}[ \t]+(.+?)[ \t]*#*[ \t]*$", re.MULTILINE)
MD_LINK_RE = re.compile(r"\[[^\]]+\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
EXTERNAL_SCHEME_RE = re.compile(r"^[A-Za-z][A-Za-z0-9+.-]{1,31}:")


def strip_frontmatter(text: str) -> tuple[dict[str, str], str]:
    match = re.match(r"^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$", text)
    assert match, "missing YAML frontmatter block"
    raw_meta, body = match.group(1), match.group(2)
    meta: dict[str, str] = {}
    lines = raw_meta.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i]
        kv = re.match(r"^([a-zA-Z0-9_-]+):\s*(.*)$", line)
        if not kv:
            i += 1
            continue
        key, val = kv.group(1), kv.group(2).strip()
        if val in (">-", ">", "|-", "|"):
            parts: list[str] = []
            i += 1
            while i < len(lines) and (lines[i].startswith(" ") or not lines[i].strip()):
                parts.append(lines[i].strip())
                i += 1
            meta[key] = " ".join(p for p in parts if p)
        else:
            meta[key] = val.strip("\"'")
            i += 1
    return meta, body


def test_every_skill_has_valid_frontmatter_and_required_sections() -> None:
    skills = install.skill_dirs(REPO_ROOT)
    assert len(skills) >= 4
    for skill in skills:
        text = (skill / "SKILL.md").read_text(encoding="utf-8")
        meta, body = strip_frontmatter(text)
        assert meta.get("name") == skill.name, f"{skill.name}: frontmatter name mismatch"
        assert len(meta.get("description", "")) >= 40, f"{skill.name}: description too short"
        headings = {h.strip().lower() for h in HEADING_RE.findall(body)}
        for required in REQUIRED_SECTIONS:
            assert required in headings, f"{skill.name}: missing required section ## {required}"


def test_every_skill_has_balanced_routing_evals() -> None:
    for skill in install.skill_dirs(REPO_ROOT):
        eval_file = skill / "routing-eval.jsonl"
        assert eval_file.is_file(), f"{skill.name}: missing routing-eval.jsonl"
        positives = 0
        negatives = 0
        seen: set[str] = set()
        for line_no, raw in enumerate(eval_file.read_text(encoding="utf-8").splitlines(), start=1):
            if not raw.strip():
                continue
            row = json.loads(raw)
            assert isinstance(row.get("prompt"), str) and row["prompt"].strip(), f"{eval_file}:{line_no} empty prompt"
            assert isinstance(row.get("expected"), bool), f"{eval_file}:{line_no} expected must be bool"
            assert row["prompt"] not in seen, f"{eval_file}:{line_no} duplicate prompt"
            seen.add(row["prompt"])
            if row["expected"]:
                positives += 1
            else:
                negatives += 1
        assert positives >= MIN_POSITIVE_ROWS, f"{skill.name}: need >= {MIN_POSITIVE_ROWS} positive evals"
        assert negatives >= MIN_NEGATIVE_ROWS, f"{skill.name}: need >= {MIN_NEGATIVE_ROWS} negative evals"


def test_engineering_rules_md_and_mdc_stay_in_parity() -> None:
    rules_dir = REPO_ROOT / "level-1-repo-hygiene" / "rules"
    md_text = (rules_dir / "engineering-rules.md").read_text(encoding="utf-8").strip()
    mdc_raw = (rules_dir / "engineering-rules.mdc").read_text(encoding="utf-8")
    meta, mdc_body = strip_frontmatter(mdc_raw)
    assert meta.get("alwaysApply") == "true"
    assert mdc_body.strip() == md_text, "engineering-rules.md and engineering-rules.mdc have drifted"


def test_team_scope_schema_and_example_are_valid_json() -> None:
    tpl = REPO_ROOT / "level-1-repo-hygiene" / "templates"
    schema = json.loads((tpl / "team-scope.schema.json").read_text(encoding="utf-8"))
    example = json.loads((tpl / "team-scope.example.json").read_text(encoding="utf-8"))
    for key in schema["required"]:
        assert key in example, f"team-scope.example.json missing required key {key}"


def test_all_relative_markdown_links_resolve() -> None:
    broken: list[str] = []
    for md in REPO_ROOT.rglob("*.md"):
        if "node_modules" in md.parts or ".git" in md.parts:
            continue
        text = md.read_text(encoding="utf-8")
        text = re.sub(r"```[\s\S]*?```", "", text)
        for target in MD_LINK_RE.findall(text):
            if target.startswith("#") or EXTERNAL_SCHEME_RE.match(target):
                continue
            rel_path = target.split("#", 1)[0]
            if not rel_path:
                continue
            resolved = (md.parent / rel_path).resolve()
            if not resolved.exists():
                broken.append(f"{md.relative_to(REPO_ROOT).as_posix()} -> {target}")
    assert not broken, "Broken relative links:\n" + "\n".join(broken)


STOPWORDS = frozenset(
    {
        "a", "an", "and", "are", "as", "at", "be", "before", "but", "by", "for", "from",
        "in", "into", "is", "it", "its", "not", "of", "on", "or", "that", "the", "this",
        "to", "use", "when", "with", "you", "your", "fires", "one", "all", "every",
    }
)


def _content_tokens(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-z]{3,}", text.lower()) if w not in STOPWORDS}


def test_sibling_skill_descriptions_do_not_collide() -> None:
    skills = install.skill_dirs(REPO_ROOT)
    tokens_by_skill: dict[str, set[str]] = {}
    for skill in skills:
        meta, _ = strip_frontmatter((skill / "SKILL.md").read_text(encoding="utf-8"))
        tokens_by_skill[skill.name] = _content_tokens(meta.get("description", ""))
    names = sorted(tokens_by_skill)
    collisions: list[str] = []
    for i, a in enumerate(names):
        for b in names[i + 1 :]:
            ta, tb = tokens_by_skill[a], tokens_by_skill[b]
            denom = min(len(ta), len(tb))
            if not denom:
                continue
            overlap = len(ta & tb) / denom
            if overlap >= 0.5:
                collisions.append(f"{a} <-> {b}: overlap {overlap:.2f} ({sorted(ta & tb)})")
    assert not collisions, "Sibling skill description overlap >= 0.50:\n" + "\n".join(collisions)
