import os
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
