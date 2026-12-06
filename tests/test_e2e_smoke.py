"""End-to-end smoke proof across all three adoption levels in a fresh sample repo."""

import re
import shlex
import shutil
import subprocess
import sys
from pathlib import Path

import install

REPO_ROOT = Path(__file__).resolve().parent.parent
GATES_DIR = REPO_ROOT / "level-1-repo-hygiene" / "gates"
LEDGER_DIR = REPO_ROOT / "level-3-parallel-scale" / "scripts"
SAMPLE_REPO = REPO_ROOT / "examples" / "sample-repo"


def run(cmd: list[str], cwd: Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, cwd=cwd, text=True, capture_output=True, check=False)


def test_end_to_end_fresh_repo_adoption(tmp_path: Path) -> None:
    # 1. Level 2 installer smoke: link skills from a non-worktree copy into a fresh profile and check clean.
    repo_copy = tmp_path / "blueprint"
    shutil.copytree(REPO_ROOT / "level-2-build-and-hardening", repo_copy / "level-2-build-and-hardening")
    profile = tmp_path / "agent-profile"
    assert install.link(repo_copy, profile) == 0
    assert install.check(repo_copy, profile) == 0
    for expected in ("do-it-right", "refine-unit", "shakedown", "vetted-doc"):
        assert (profile / "skills" / expected / "SKILL.md").is_file()

    # 2. Copy sample repo into a fresh git repository on main.
    sample = tmp_path / "sample-service"
    shutil.copytree(SAMPLE_REPO, sample)
    assert run(["git", "init", "-b", "main"], sample).returncode == 0
    assert run(["git", "config", "user.email", "smoke@example.com"], sample).returncode == 0
    assert run(["git", "config", "user.name", "Smoke Test"], sample).returncode == 0
    assert run(["git", "config", "commit.gpgsign", "false"], sample).returncode == 0
    assert run(["git", "add", "."], sample).returncode == 0
    assert run(["git", "commit", "-m", "chore: initial sample"], sample).returncode == 0

    # 3. Clean feature branch with honest failing test, lean comments, and per-unit ledger entry.
    assert run(["git", "checkout", "-b", "feat/bulk-discount"], sample).returncode == 0
    (sample / "src" / "pricing.mjs").write_text(
        "export function applyDiscount(amountCents, percentOff) {\n"
        "  if (percentOff < 0 || percentOff > 100) {\n"
        "    throw new RangeError('percentOff must be between 0 and 100');\n"
        "  }\n"
        "  return Math.round((amountCents * (100 - percentOff)) / 100);\n"
        "}\n\n"
        "export function bulkDiscountPercent(quantity) {\n"
        "  if (quantity >= 50) return 15;\n"
        "  if (quantity >= 10) return 5;\n"
        "  return 0;\n"
        "}\n",
        encoding="utf-8",
    )
    (sample / "src" / "pricing.test.mjs").write_text(
        "import assert from 'node:assert/strict';\n"
        "import test from 'node:test';\n"
        "import { applyDiscount, bulkDiscountPercent } from './pricing.mjs';\n\n"
        "test('applyDiscount reduces cents accurately', () => {\n"
        "  assert.equal(applyDiscount(1000, 20), 800);\n"
        "});\n\n"
        "test('bulkDiscountPercent applies tier thresholds', () => {\n"
        "  assert.equal(bulkDiscountPercent(5), 0);\n"
        "  assert.equal(bulkDiscountPercent(10), 5);\n"
        "  assert.equal(bulkDiscountPercent(50), 15);\n"
        "});\n",
        encoding="utf-8",
    )
    (sample / "_planning" / "status" / "units" / "2026-12-04-bulk-discount.md").write_text(
        "---\ndate: 2026-12-04\nunit: bulk-discount\nsummary: Added volume discount tiers.\n---\nVerified.\n",
        encoding="utf-8",
    )
    (sample / "_planning" / "capabilities" / "core" / "2026-12-04-bulk-discount.md").write_text(
        "---\ndate: 2026-12-04\ncapability: Volume discount tiers\n---\n5% at 10+, 15% at 50+.\n",
        encoding="utf-8",
    )
    assert run(["git", "add", "."], sample).returncode == 0
    assert run(["git", "commit", "-m", "feat: add bulk discount tiers"], sample).returncode == 0

    # Level 1 gates pass on the clean feature branch.
    comment_ok = run(["node", str(GATES_DIR / "comment-gate.mjs"), "--base", "main", "--strict"], sample)
    assert comment_ok.returncode == 0, comment_ok.stdout + comment_ok.stderr

    budget_ok = run(["node", str(GATES_DIR / "diff-budget.mjs"), "--base", "main", "--enforce", "--max", "300"], sample)
    assert budget_ok.returncode == 0, budget_ok.stdout + budget_ok.stderr

    prove_ok = run(
        ["node", str(GATES_DIR / "prove-red.mjs"), "--base", "main", "--cmd", "node --test {files}"],
        sample,
    )
    assert prove_ok.returncode == 0, prove_ok.stdout + prove_ok.stderr

    # Level 3 ledger & capabilities scripts pass on the clean feature branch.
    ledger_check = run(["node", str(LEDGER_DIR / "check-ledger-layout.mjs"), "--base", "main"], sample)
    assert ledger_check.returncode == 0, ledger_check.stdout + ledger_check.stderr

    ledger_view = run(["node", str(LEDGER_DIR / "build-ledger.mjs")], sample)
    assert ledger_view.returncode == 0 and "bulk-discount" in ledger_view.stdout

    cap_view = run(["node", str(LEDGER_DIR / "build-capabilities.mjs")], sample)
    assert cap_view.returncode == 0 and "Volume discount tiers" in cap_view.stdout

    # 4. Deliberately violate comment gate and frozen ledger file -> both must fail loudly.
    (sample / "src" / "pricing.mjs").write_text(
        "// Line 1 of a verbose narration comment\n"
        "// Line 2 explaining what the next line obviously does\n"
        "// Line 3 still narrating instead of letting code speak\n"
        "export const noisy = 1;\n",
        encoding="utf-8",
    )
    comment_fail = run(["node", str(GATES_DIR / "comment-gate.mjs"), "--base", "main", "--strict"], sample)
    assert comment_fail.returncode == 1

    with (sample / "_planning" / "IMPLEMENTATION-STATUS.md").open("a", encoding="utf-8") as fh:
        fh.write("- **2026-12-04 bad-append**: Should be blocked by check-ledger-layout.\n")
    assert run(["git", "add", "_planning/IMPLEMENTATION-STATUS.md"], sample).returncode == 0
    assert run(["git", "commit", "-m", "chore: test frozen ledger violation"], sample).returncode == 0
    ledger_fail = run(["node", str(LEDGER_DIR / "check-ledger-layout.mjs"), "--base", "main"], sample)
    assert ledger_fail.returncode == 1
    assert "IMPLEMENTATION-STATUS.md is frozen" in ledger_fail.stderr

    # Ensure Python CLI entrypoint runs cleanly too.
    cli_help = run([sys.executable, str(REPO_ROOT / "install.py"), "--help"], REPO_ROOT)
    assert cli_help.returncode == 0


def test_adoption_pull_request_passes_the_gates_it_installs(tmp_path: Path) -> None:
    service = tmp_path / "service"
    service.mkdir()
    git = ["git", "-c", "core.hooksPath=", "-c", "commit.gpgsign=false", "-c", "user.email=s@example.com", "-c", "user.name=S"]
    assert run([*git, "init", "-b", "main"], service).returncode == 0
    (service / "README.md").write_text("# service\n", encoding="utf-8")
    assert run([*git, "add", "."], service).returncode == 0
    assert run([*git, "commit", "-m", "chore: initial"], service).returncode == 0
    assert run([*git, "checkout", "-b", "chore/adopt-gates"], service).returncode == 0
    assert install.init_repo(install.REPO, service, level=3, with_ci=True) == 0
    assert run([*git, "add", "."], service).returncode == 0
    assert run([*git, "commit", "-m", "chore: adopt agentic gates"], service).returncode == 0
    shutil.copytree(GATES_DIR / "node_modules", service / "scripts" / "agent-gates" / "node_modules")

    workflow = (service / ".github" / "workflows" / "agentic-gates.yml").read_text(encoding="utf-8")
    commands = [
        shlex.split(line.split("node ", 1)[1].replace('"origin/$BASE_REF"', "main"))
        for line in workflow.splitlines()
        if "node scripts/" in line and not line.lstrip().startswith("#")
    ]
    assert len(commands) == 3, workflow
    for guarded in re.findall(r"\[ -f (\S+) \]", workflow):
        assert (service / guarded).is_file(), f"workflow skips a step guarded on missing {guarded}"
    for args in commands:
        result = run(["node", *args], service)
        assert result.returncode == 0, f"{args[0]}: {result.stdout}{result.stderr}"