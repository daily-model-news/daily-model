"""Builds the real site and proves that nothing secret or readable is in it.

Everything in the site folder can be downloaded by anyone, so this runs before every release.
"""

import re
import subprocess
from pathlib import Path

import pytest

from collector.secret_shapes import PASSCODE_SETTING, SECRET_SHAPE
from collector.site import build_site

PROJECT = Path(__file__).parent.parent
LOOKS_SECRET = re.compile(SECRET_SHAPE.pattern.encode())


@pytest.fixture(scope="module")
def site(tmp_path_factory: pytest.TempPathFactory) -> Path:
    folder = tmp_path_factory.mktemp("published") / "site"
    build_site(site_folder=folder)
    return folder


def files_in(folder: Path) -> list[Path]:
    return [path for path in folder.rglob("*") if path.is_file()]


def test_the_browser_never_receives_a_secret(site: Path) -> None:
    for path in files_in(site):
        contents = path.read_bytes()
        assert not LOOKS_SECRET.search(contents), path
        assert PASSCODE_SETTING.encode() not in contents, path


def test_only_locked_news_is_published(site: Path) -> None:
    for path in files_in(site / "data"):
        # Facts about models are public. Everything about the news is locked.
        is_public = path.relative_to(site).as_posix() in ("data/lock.json", "data/models.json")
        assert is_public or path.suffix == ".locked", path
        if path.suffix == ".locked":
            assert not re.search(rb"headline|https://", path.read_bytes()), path


def test_no_collector_code_is_published(site: Path) -> None:
    assert not [path for path in files_in(site) if path.suffix in (".py", ".toml", ".yml", ".env")]


def test_git_holds_no_secret_or_readable_edition() -> None:
    listed = subprocess.run(["git", "ls-files"], cwd=PROJECT, capture_output=True, text=True)
    if listed.returncode != 0:
        pytest.skip("this copy of the project is not a git repository")
    for name in listed.stdout.splitlines():
        assert not name.startswith(("data/editions/", "site/", ".env")), name
        path = PROJECT / name
        if path.is_file():
            assert not LOOKS_SECRET.search(path.read_bytes()), name
