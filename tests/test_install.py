import os
import subprocess
from pathlib import Path

import pytest

import install


def make_skill(root: Path, name: str, body: str = "body") -> Path:
    folder = root / name
    (folder / "references").mkdir(parents=True)
    (folder / "SKILL.md").write_text(f"# {name}\n{body}\n", encoding="utf-8")
    (folder / "references" / "notes.md").write_text("notes\n", encoding="utf-8")
    return folder


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    root = tmp_path / "repo"
    skills_dir = root / "level-2-build-and-hardening" / "skills"
    make_skill(skills_dir, "alpha")
    make_skill(skills_dir, "beta")
    (skills_dir / "not-a-skill").mkdir()
    return root


@pytest.fixture
def profile(tmp_path: Path) -> Path:
    folder = tmp_path / "profile"
    (folder / "skills" / "other-installed").mkdir(parents=True)
    return folder


def test_link_into_empty_profile_then_check_is_clean(repo: Path, profile: Path) -> None:
    assert install.link(repo, profile) == 0
    assert (profile / "skills" / "alpha" / "SKILL.md").read_text(encoding="utf-8").startswith("# alpha")
    assert install.state(repo / "level-2-build-and-hardening" / "skills" / "alpha", profile / "skills" / "alpha") == "linked"
    assert install.check(repo, profile) == 0


def test_folders_that_are_not_skills_are_left_alone(repo: Path, profile: Path) -> None:
    install.link(repo, profile)
    assert not (profile / "skills" / "not-a-skill").exists()
    assert (profile / "skills" / "other-installed").is_dir()
    assert install.link_target(profile / "skills" / "other-installed") is None


def test_identical_copy_is_moved_aside_and_linked(repo: Path, profile: Path) -> None:
    make_skill(profile / "skills", "alpha")
    assert install.link(repo, profile) == 0
    assert install.state(repo / "level-2-build-and-hardening" / "skills" / "alpha", profile / "skills" / "alpha") == "linked"
    kept = list((profile / "skills-replaced").glob("*/alpha/SKILL.md"))
    assert len(kept) == 1


def test_differing_copy_is_refused_and_untouched(repo: Path, profile: Path) -> None:
    make_skill(profile / "skills", "alpha", body="edited in place")
    assert install.link(repo, profile) == 1
    assert install.link_target(profile / "skills" / "alpha") is None
    assert "edited in place" in (profile / "skills" / "alpha" / "SKILL.md").read_text(encoding="utf-8")
    assert install.state(repo / "level-2-build-and-hardening" / "skills" / "beta", profile / "skills" / "beta") == "linked"
    assert install.check(repo, profile) == 1


def test_unlink_restores_the_folder_that_was_moved_aside(repo: Path, profile: Path) -> None:
    make_skill(profile / "skills", "alpha")
    install.link(repo, profile)
    assert install.unlink(repo, profile) == 0
    assert install.link_target(profile / "skills" / "alpha") is None
    assert (profile / "skills" / "alpha" / "SKILL.md").exists()
    assert not (profile / "skills" / "beta").exists()


def test_worktree_checkout_is_refused(repo: Path, profile: Path) -> None:
    (repo / ".git").write_text("gitdir: /tmp/fake-worktree\n", encoding="utf-8")
    assert install.link(repo, profile) == 1
    assert not (profile / "skills" / "alpha").exists()


def test_link_pointing_elsewhere_is_refused(repo: Path, profile: Path, tmp_path: Path) -> None:
    other = make_skill(tmp_path / "other", "alpha")
    install.make_link(other, profile / "skills" / "alpha")
    assert install.link(repo, profile) == 1
    assert install.link_target(profile / "skills" / "alpha") == Path(os.path.realpath(other))


def test_init_level_1_bootstraps_without_overwriting(tmp_path: Path) -> None:
    target = tmp_path / "user-app"
    target.mkdir()
    (target / "CLAUDE.md").write_text("# My custom instructions\n", encoding="utf-8")

    assert install.init_repo(install.REPO, target, level=1, with_ci=True, dry_run=True) == 0
    assert not (target / "scripts" / "agent-gates" / "comment-gate.mjs").exists()

    assert install.init_repo(install.REPO, target, level=1, with_ci=True, dry_run=False) == 0
    assert (target / "CLAUDE.md").read_text(encoding="utf-8") == "# My custom instructions\n"
    assert (target / "AGENTS.md").is_file()
    assert (target / "docs" / "agent-rules" / "engineering-rules.md").is_file()
    assert (target / ".cursor" / "rules" / "engineering-rules.mdc").is_file()
    assert (target / "scripts" / "agent-gates" / "comment-gate.mjs").is_file()
    assert (target / ".github" / "workflows" / "agentic-gates.yml").is_file()


def test_init_level_3_adds_ledger_scripts_hook_and_dirs(tmp_path: Path) -> None:
    target = tmp_path / "team-app"
    target.mkdir()
    assert install.init_repo(install.REPO, target, level=3) == 0
    assert (target / "scripts" / "build-ledger.mjs").is_file()
    assert (target / "scripts" / "build-capabilities.mjs").is_file()
    assert (target / "scripts" / "check-ledger-layout.mjs").is_file()
    assert (target / ".claude" / "hooks" / "ledger-guard.py").is_file()
    assert (target / "_planning" / "PLATFORM-CAPABILITIES.md").is_file()
    assert (target / "_planning" / "status" / "units" / ".gitkeep").is_file()
    assert (target / "_planning" / "capabilities" / ".gitkeep").is_file()


def test_init_ignores_the_gate_dependencies_once(tmp_path: Path) -> None:
    target = tmp_path / "svc"
    target.mkdir()
    (target / ".gitignore").write_text("/dist", encoding="utf-8")
    assert install.init_repo(install.REPO, target, level=1) == 0
    assert install.init_repo(install.REPO, target, level=1) == 0
    lines = (target / ".gitignore").read_text(encoding="utf-8").splitlines()
    assert lines == ["/dist", "scripts/agent-gates/node_modules/"]


def test_init_leaves_gitignore_alone_when_node_modules_is_already_ignored(tmp_path: Path) -> None:
    target = tmp_path / "svc"
    target.mkdir()
    subprocess.run(["git", "init", "-q"], cwd=target, check=True)
    (target / ".gitignore").write_text("node_modules/\n", encoding="utf-8")
    assert install.init_repo(install.REPO, target, level=1) == 0
    assert (target / ".gitignore").read_text(encoding="utf-8") == "node_modules/\n"

def test_init_asks_git_when_a_later_rule_re_includes_the_gate_dependencies(tmp_path: Path) -> None:
    target = tmp_path / "svc"
    target.mkdir()
    subprocess.run(["git", "init", "-q"], cwd=target, check=True)
    (target / ".gitignore").write_text("node_modules/\n!scripts/agent-gates/node_modules/\n", encoding="utf-8")
    assert install.init_repo(install.REPO, target, level=1) == 0
    assert (target / ".gitignore").read_text(encoding="utf-8").splitlines()[-1] == "scripts/agent-gates/node_modules/"


def test_init_ignores_the_folder_when_an_unrelated_rule_matches_a_file_name(tmp_path: Path) -> None:
    target = tmp_path / "svc"
    target.mkdir()
    subprocess.run(["git", "init", "-q"], cwd=target, check=True)
    (target / ".gitignore").write_text("package\n", encoding="utf-8")
    assert install.init_repo(install.REPO, target, level=1) == 0
    assert (target / ".gitignore").read_text(encoding="utf-8").splitlines() == ["package", install.GATES_IGNORE]


def test_init_adds_the_rule_before_git_init_even_with_a_broad_one(tmp_path: Path) -> None:
    target = tmp_path / "svc"
    target.mkdir()
    (target / ".gitignore").write_text("node_modules/\n!scripts/agent-gates/node_modules/\n", encoding="utf-8")
    assert install.init_repo(install.REPO, target, level=1) == 0
    assert (target / ".gitignore").read_text(encoding="utf-8").splitlines()[-1] == install.GATES_IGNORE


def test_init_adds_the_rule_when_git_is_not_installed(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    target = tmp_path / "svc"
    target.mkdir()

    def no_git(*args: object, **kwargs: object) -> None:
        raise FileNotFoundError("git")

    monkeypatch.setattr(install.subprocess, "run", no_git)
    assert install.init_repo(install.REPO, target, level=1) == 0
    assert (target / ".gitignore").read_text(encoding="utf-8").splitlines() == [install.GATES_IGNORE]


def test_init_warns_once_when_a_nested_rule_re_includes_the_gate_dependencies(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    target = tmp_path / "svc"
    (target / "scripts" / "agent-gates").mkdir(parents=True)
    subprocess.run(["git", "init", "-q"], cwd=target, check=True)
    (target / "scripts" / "agent-gates" / ".gitignore").write_text("!node_modules/\n", encoding="utf-8")
    assert install.init_repo(install.REPO, target, level=1) == 0
    assert "another rule re-includes it" in capsys.readouterr().out
    assert install.init_repo(install.REPO, target, level=1) == 0
    assert (target / ".gitignore").read_text(encoding="utf-8").splitlines() == [install.GATES_IGNORE]

