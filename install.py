"""Install Level 2 skills into an agent profile, check for drift, or bootstrap a repo with Level 1/3."""

import argparse
import hashlib
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

REPO = Path(__file__).resolve().parent
SKILLS_ROOT_REL = Path("level-2-build-and-hardening") / "skills"
GENERATED = {"node_modules", "__pycache__", ".pytest_cache"}


def skills_root(repo: Path) -> Path:
    candidate = repo / SKILLS_ROOT_REL
    if candidate.is_dir():
        return candidate
    return repo / "skills"


def skill_dirs(repo: Path) -> list[Path]:
    """Skills sit at <skills_root>/<name>, or one level down at <skills_root>/<group>/<name>."""
    root = skills_root(repo)
    if not root.is_dir():
        return []
    top = [d for d in root.iterdir() if d.is_dir()]
    found = [d for d in top if (d / "SKILL.md").is_file()]
    for group in top:
        if group not in found:
            found += [d for d in group.iterdir() if d.is_dir() and (d / "SKILL.md").is_file()]
    return sorted(found, key=lambda d: d.name)


def fingerprint(folder: Path) -> dict[str, str]:
    found = {}
    for top, dirs, files in os.walk(folder):
        here = Path(top)
        # A link is recorded, never followed, so a folder holding one the repository lacks counts as different.
        for name in [d for d in dirs if link_target(here / d) is not None]:
            found[(here / name).relative_to(folder).as_posix()] = "link"
        dirs[:] = [d for d in dirs if d not in GENERATED and link_target(here / d) is None]
        for name in files:
            path = here / name
            found[path.relative_to(folder).as_posix()] = hashlib.sha256(path.read_bytes()).hexdigest()
    return found


def link_target(path: Path) -> Path | None:
    """Where a symlink or junction points, or None for a real folder or nothing."""
    try:
        os.readlink(path)
    except OSError:
        return None
    return Path(os.path.realpath(path))


def make_link(source: Path, dest: Path) -> None:
    if os.name == "nt":
        import _winapi

        _winapi.CreateJunction(str(source), str(dest))
    else:
        os.symlink(source, dest, target_is_directory=True)


def remove_link(dest: Path) -> None:
    # On Windows rmdir removes a junction and leaves its target alone.
    if os.name == "nt":
        os.rmdir(dest)
    else:
        os.unlink(dest)


def state(skill: Path, installed: Path) -> str:
    target = link_target(installed)
    if target is not None:
        return "linked" if target == Path(os.path.realpath(skill)) else "linked elsewhere"
    if not installed.exists():
        return "missing"
    try:
        return "identical copy" if fingerprint(installed) == fingerprint(skill) else "differs"
    except OSError:
        return "unreadable"


def carry_node_modules(old: Path, skill: Path) -> None:
    for top, dirs, _ in os.walk(old):
        dirs[:] = [d for d in dirs if link_target(Path(top) / d) is None]
        if "node_modules" not in dirs:
            continue
        dirs.remove("node_modules")
        dest = skill / Path(top).relative_to(old) / "node_modules"
        if dest.exists():
            continue
        # Copy under a temporary name so a failed copy is never mistaken for a finished one.
        partial = dest.with_name("node_modules.partial")
        shutil.rmtree(partial, ignore_errors=True)
        shutil.copytree(Path(top) / "node_modules", partial, symlinks=True)
        os.rename(partial, dest)


def replace_with_link(skill: Path, installed: Path, backup: Path) -> None:
    carry_node_modules(installed, skill)
    backup.mkdir(parents=True, exist_ok=True)
    kept = backup / installed.name
    # os.rename is all or nothing. shutil.move would fall back to copy and delete on a locked folder.
    os.rename(installed, kept)
    try:
        make_link(skill, installed)
    except OSError:
        os.rename(kept, installed)
        raise


def link(repo: Path, profile: Path, existing_only: bool = False) -> int:
    if (repo / ".git").is_file():
        print("refused: this is a git worktree. Link from the main checkout, which stays in place.")
        return 1
    skills = profile / "skills"
    skills.mkdir(parents=True, exist_ok=True)
    backup = profile / "skills-replaced" / time.strftime("%Y%m%d-%H%M%S")
    refused = 0
    for skill in skill_dirs(repo):
        installed = skills / skill.name
        found = state(skill, installed)
        if found == "missing" and existing_only:
            print(f"skipped  {skill.name}: not in this profile")
            continue
        try:
            if found == "missing":
                make_link(skill, installed)
            elif found == "identical copy":
                replace_with_link(skill, installed, backup)
            elif found != "linked":
                raise OSError(found)
        except OSError as error:
            refused += 1
            print(f"refused  {skill.name}: {error}, left as it is")
            continue
        print(f"linked   {skill.name}")
    return 1 if refused else 0


def uncommitted(repo: Path) -> list[str]:
    if not (repo / ".git").exists():
        return []
    rel = skills_root(repo).relative_to(repo).as_posix()
    try:
        done = subprocess.run(
            ["git", "-C", str(repo), "status", "--porcelain", "--", rel],
            capture_output=True,
            text=True,
            check=False,
        )
    except OSError as error:
        return [f"git could not run: {error}"]
    if done.returncode:
        return [f"git status failed: {done.stderr.strip()}"]
    return [line for line in done.stdout.splitlines() if line.strip()]


def check(repo: Path, profile: Path) -> int:
    drift = 0
    for skill in skill_dirs(repo):
        found = state(skill, profile / "skills" / skill.name)
        drift += found != "linked"
        print(f"{found:<17}{skill.name}")
    changed = uncommitted(repo)
    for line in changed:
        print(f"uncommitted      {line}")
    return 1 if drift or changed else 0


def unlink(repo: Path, profile: Path) -> int:
    failed = 0
    for skill in skill_dirs(repo):
        installed = profile / "skills" / skill.name
        found = state(skill, installed)
        if found not in ("linked", "missing"):
            continue
        # A restored folder leaves skills-replaced, so what remains is the latest copy not yet put back.
        kept = sorted((profile / "skills-replaced").glob(f"*/{skill.name}"))
        try:
            if found == "linked":
                remove_link(installed)
            if kept:
                os.rename(kept[-1], installed)
        except OSError as error:
            failed += 1
            print(f"failed   {skill.name}: {error}")
            continue
        if found == "linked" or kept:
            print(f"unlinked {skill.name}" + (", old folder restored" if kept else ""))
    return 1 if failed else 0


LEVEL_1_FILES: tuple[tuple[str, str], ...] = (
    ("level-1-repo-hygiene/rules/engineering-rules.md", "docs/agent-rules/engineering-rules.md"),
    ("level-1-repo-hygiene/rules/write-it-boring.md", "docs/agent-rules/write-it-boring.md"),
    ("level-1-repo-hygiene/rules/engineering-rules.mdc", ".cursor/rules/engineering-rules.mdc"),
    ("level-1-repo-hygiene/templates/CLAUDE.md.template", "CLAUDE.md"),
    ("level-1-repo-hygiene/templates/AGENTS.md.template", "AGENTS.md"),
    ("level-1-repo-hygiene/gates/comment-gate.mjs", "scripts/agent-gates/comment-gate.mjs"),
    ("level-1-repo-hygiene/gates/diff-budget.mjs", "scripts/agent-gates/diff-budget.mjs"),
    ("level-1-repo-hygiene/gates/prove-red.mjs", "scripts/agent-gates/prove-red.mjs"),
    ("level-1-repo-hygiene/gates/paths.mjs", "scripts/agent-gates/paths.mjs"),
    ("level-1-repo-hygiene/gates/package.json", "scripts/agent-gates/package.json"),
    ("level-1-repo-hygiene/gates/package-lock.json", "scripts/agent-gates/package-lock.json"),
)
LEVEL_1_CI = ("level-1-repo-hygiene/templates/agentic-gates.yml", ".github/workflows/agentic-gates.yml")
LEVEL_3_FILES: tuple[tuple[str, str], ...] = (
    ("level-3-parallel-scale/scripts/build-ledger.mjs", "scripts/build-ledger.mjs"),
    ("level-3-parallel-scale/scripts/build-capabilities.mjs", "scripts/build-capabilities.mjs"),
    ("level-3-parallel-scale/scripts/check-ledger-layout.mjs", "scripts/check-ledger-layout.mjs"),
    ("level-3-parallel-scale/hooks/ledger-guard.py", ".claude/hooks/ledger-guard.py"),
    ("level-3-parallel-scale/templates/PLATFORM-CAPABILITIES.md", "_planning/PLATFORM-CAPABILITIES.md"),
)
LEVEL_3_DIRS: tuple[str, ...] = ("_planning/status/units", "_planning/capabilities")
GATES_IGNORE = "scripts/agent-gates/node_modules/"


def git_ignores(target: Path) -> bool | None:
    try:
        probe = subprocess.run(
            ["git", "check-ignore", "-q", "--no-index", GATES_IGNORE], cwd=target, capture_output=True, check=False
        )
    except OSError:
        return None
    return probe.returncode == 0 if probe.returncode in (0, 1) else None


def ignore_gate_dependencies(target: Path, dry_run: bool) -> None:
    path = target / ".gitignore"
    text = path.read_text(encoding="utf-8") if path.exists() else ""
    ignored = git_ignores(target)
    if ignored:
        return
    if GATES_IGNORE in (line.strip() for line in text.splitlines()):
        if ignored is False:
            print(f"warning  .gitignore lists {GATES_IGNORE} but another rule re-includes it")
        return
    if dry_run:
        print(f"would    add {GATES_IGNORE} to .gitignore")
        return
    separator = "\n" if text and not text.endswith("\n") else ""
    with path.open("a", encoding="utf-8", newline="") as handle:
        handle.write(f"{separator}{GATES_IGNORE}\n")
    print(f"update   .gitignore ({GATES_IGNORE})")
    if git_ignores(target) is False:
        print(f"warning  .gitignore lists {GATES_IGNORE} but another rule re-includes it")


def init_repo(repo: Path, target: Path, level: int = 1, with_ci: bool = False, dry_run: bool = False) -> int:
    if not target.is_dir():
        print(f"error: target repository folder does not exist: {target}")
        return 1
    files = list(LEVEL_1_FILES)
    if with_ci:
        files.append(LEVEL_1_CI)
    if level >= 3:
        files.extend(LEVEL_3_FILES)

    for src_rel, dst_rel in files:
        src = repo / src_rel
        dst = target / dst_rel
        if dst.exists():
            print(f"skip     {dst_rel} (already exists)")
            continue
        if dry_run:
            print(f"would    {dst_rel}")
            continue
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
        print(f"create   {dst_rel}")
    ignore_gate_dependencies(target, dry_run)

    if level >= 3:
        for dir_rel in LEVEL_3_DIRS:
            keep = target / dir_rel / ".gitkeep"
            if keep.exists() or (target / dir_rel).is_dir() and any((target / dir_rel).iterdir()):
                print(f"skip     {dir_rel}/ (already exists)")
                continue
            if dry_run:
                print(f"would    {dir_rel}/.gitkeep")
                continue
            keep.parent.mkdir(parents=True, exist_ok=True)
            keep.write_text("", encoding="utf-8")
            print(f"create   {dir_rel}/.gitkeep")

    if not dry_run:
        print("\nNext steps:")
        print("  1. cd scripts/agent-gates && npm ci --no-audit --no-fund")
        print("  2. Edit CLAUDE.md and AGENTS.md with your service's real commands and directory map.")
        if level >= 3:
            py_cmd = "python" if os.name == "nt" else "python3"
            print(
                f"  3. Wire .claude/hooks/ledger-guard.py ({py_cmd} .claude/hooks/ledger-guard.py) "
                "as a Stop hook in .claude/settings.json."
            )
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["link", "check", "unlink", "init"])
    default = os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude"
    parser.add_argument("--profile", type=Path, default=Path(default), help="profile folder, default ~/.claude")
    parser.add_argument("--existing-only", action="store_true", help="link: never add a skill the profile lacks")
    parser.add_argument("--repo", type=Path, help="init: target repository folder to bootstrap")
    parser.add_argument("--level", type=int, choices=[1, 3], default=1, help="init: adoption level (1 or 3)")
    parser.add_argument("--with-ci", action="store_true", help="init: also add .github/workflows/agentic-gates.yml")
    parser.add_argument("--dry-run", action="store_true", help="init: show files that would be created without writing")
    args = parser.parse_args()
    if args.command == "init":
        if args.repo is None:
            parser.error("init requires --repo <path>")
        return init_repo(REPO, args.repo.expanduser().resolve(), level=args.level, with_ci=args.with_ci, dry_run=args.dry_run)
    profile = args.profile.expanduser()
    if args.command == "link":
        return link(REPO, profile, args.existing_only)
    return {"check": check, "unlink": unlink}[args.command](REPO, profile)


if __name__ == "__main__":
    sys.exit(main())
