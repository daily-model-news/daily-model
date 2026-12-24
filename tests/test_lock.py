"""Locking the site, so nothing readable is ever published."""

import json
from datetime import date
from pathlib import Path

import pytest
from cryptography.exceptions import InvalidTag

from collector.edition import arrange_edition, save_edition
from collector.lock import PASSCODE_SETTING, PasscodeError, lock, make_key, read_passcode, unlock
from collector.models import Link, Story
from collector.site import build_site

PASSCODE = "example words for tests only"
SALT = b"0123456789abcdef"


@pytest.fixture(scope="module")
def key() -> bytes:
    return make_key(PASSCODE, SALT)


def test_the_right_key_opens_a_file(key: bytes) -> None:
    assert unlock(lock(b"news", "a.locked", key), "a.locked", key) == b"news"


def test_a_wrong_passcode_does_not(key: bytes) -> None:
    with pytest.raises(InvalidTag):
        unlock(lock(b"news", "a", key), "a", make_key("some other words", SALT))


def test_altered_or_swapped_files_are_refused(key: bytes) -> None:
    locked = lock(b"news", "monday", key)
    with pytest.raises(InvalidTag):
        unlock(locked[:-1] + bytes([locked[-1] ^ 1]), "monday", key)
    with pytest.raises(InvalidTag):
        unlock(locked, "tuesday", key)


def test_stray_spaces_in_a_passcode_are_forgiven(key: bytes) -> None:
    assert make_key(f"  {PASSCODE.replace(' ', '  ')} ", SALT) == key


def test_short_passcodes_are_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    for weak in ("", "1234", " " * 40):
        monkeypatch.setenv(PASSCODE_SETTING, weak)
        with pytest.raises(PasscodeError):
            read_passcode()


def test_the_site_holds_no_readable_news(tmp_path: Path) -> None:
    data, site = tmp_path / "data", tmp_path / "site"
    stories = [
        Story(f"Secretheadline {number}", [Link("News", f"https://news.com/{number}")])
        for number in range(6)
    ]
    save_edition(arrange_edition(date(2026, 1, 5), stories, set(), []), data)
    build_site(PASSCODE, data, site)

    files = [path for path in site.rglob("*") if path.is_file()]
    assert not any(b"Secretheadline" in path.read_bytes() for path in files)
    assert sorted(
        path.relative_to(site / "data").as_posix()
        for path in files
        if "data" in path.parts[len(site.parts) :]
    ) == [
        "archive.locked",
        "editions/2026-01-05.locked",
        "lock.json",
    ]

    settings = (data / "lock.json").read_text()
    build_site(PASSCODE, data, site)
    assert (data / "lock.json").read_text() == settings, "a new salt would sign the phone out"
    assert set(json.loads(settings)) == {"salt", "rounds"}
