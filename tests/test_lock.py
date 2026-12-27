"""Locking the site, so nothing readable is ever published."""

import base64
import json
from datetime import date
from pathlib import Path

import pytest
from cryptography.exceptions import InvalidTag

from collector.edition import arrange_edition, save_edition
from collector.lock import (
    KEY_ROUNDS,
    LockSettings,
    PasscodeError,
    check_strength,
    load_or_create_settings,
    lock,
    make_key,
    read_passcode,
    unlock,
)
from collector.models import Link, Story
from collector.secret_shapes import PASSCODE_SETTING
from collector.site import build_site
from collector.vault import change_passcode, lock_editions, unlock_editions

PASSCODE = "example words for tests only"
SETTINGS = LockSettings(b"0123456789abcdef", KEY_ROUNDS)


@pytest.fixture(scope="module")
def key() -> bytes:
    return make_key(PASSCODE, SETTINGS)


def test_the_right_key_opens_a_file(key: bytes) -> None:
    assert unlock(lock(b"news", "a.locked", key), "a.locked", key) == b"news"


def test_a_wrong_passcode_does_not(key: bytes) -> None:
    with pytest.raises(InvalidTag):
        unlock(lock(b"news", "a", key), "a", make_key("some other words", SETTINGS))


def test_altered_or_swapped_files_are_refused(key: bytes) -> None:
    locked = lock(b"news", "monday", key)
    with pytest.raises(InvalidTag):
        unlock(locked[:-1] + bytes([locked[-1] ^ 1]), "monday", key)
    with pytest.raises(InvalidTag):
        unlock(locked, "tuesday", key)


def test_stray_spaces_in_a_passcode_are_forgiven(key: bytes) -> None:
    assert make_key(f"  {PASSCODE.replace(' ', '  ')} ", SETTINGS) == key


def test_short_passcodes_are_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    for weak in ("", "1234", " " * 40):
        monkeypatch.setenv(PASSCODE_SETTING, weak)
        with pytest.raises(PasscodeError):
            read_passcode()


def make_data(folder: Path) -> None:
    stories = [
        Story(f"Secretheadline {number}", [Link("News", f"https://news.com/{number}")])
        for number in range(10)
    ]
    save_edition(arrange_edition(date(2026, 1, 5), stories, set(), []), folder)


def test_the_site_holds_no_readable_news(tmp_path: Path) -> None:
    data, site = tmp_path / "data", tmp_path / "site"
    make_data(data)
    lock_editions(PASSCODE, data)
    build_site(data, site)

    files = [path for path in site.rglob("*") if path.is_file()]
    assert not any(b"Secretheadline" in path.read_bytes() for path in files)
    news = [path for path in (site / "data").rglob("*") if path.is_file()]
    assert sorted(path.name for path in news) == [
        "2026-01-05.locked",
        "archive.locked",
        "lock.json",
    ]


def test_a_fresh_computer_can_restore_every_edition(tmp_path: Path) -> None:
    make_data(tmp_path)
    edition, archive = tmp_path / "editions" / "2026-01-05.json", tmp_path / "archive.json"
    originals = edition.read_bytes(), archive.read_bytes()
    lock_editions(PASSCODE, tmp_path)
    edition.unlink()
    archive.unlink()

    with pytest.raises(PasscodeError, match="unlock command first"):
        lock_editions(PASSCODE, tmp_path)
    unlock_editions(PASSCODE, tmp_path)
    assert (edition.read_bytes(), archive.read_bytes()) == originals


def test_only_changed_files_are_locked_again(tmp_path: Path) -> None:
    make_data(tmp_path)
    assert lock_editions(PASSCODE, tmp_path) == 2
    assert lock_editions(PASSCODE, tmp_path) == 0


def test_a_mistyped_passcode_changes_nothing(tmp_path: Path) -> None:
    make_data(tmp_path)
    lock_editions(PASSCODE, tmp_path)
    before = {path: path.read_bytes() for path in tmp_path.rglob("*") if path.is_file()}
    for action in (lock_editions, unlock_editions):
        with pytest.raises(PasscodeError, match="doesn't match"):
            action("a different set of words", tmp_path)
    assert before == {path: path.read_bytes() for path in tmp_path.rglob("*") if path.is_file()}


def test_the_passcode_can_be_changed_without_a_new_salt(tmp_path: Path) -> None:
    make_data(tmp_path)
    lock_editions(PASSCODE, tmp_path)
    salt = (tmp_path / "locked" / "lock.json").read_bytes()
    change_passcode("a different set of words", tmp_path)
    assert unlock_editions("a different set of words", tmp_path) == 2
    assert (tmp_path / "locked" / "lock.json").read_bytes() == salt


def test_long_but_guessable_passcodes_are_refused() -> None:
    for weak in ("aaaaaaaaaaaaaaaaaaaa", "passwordpassword", "1234567890123456"):
        with pytest.raises(PasscodeError, match="easy to guess"):
            check_strength(weak)
    assert check_strength(PASSCODE) == PASSCODE


def test_weakened_lock_settings_are_refused(tmp_path: Path) -> None:
    path = tmp_path / "lock.json"
    path.write_text(json.dumps({"salt": "MDEyMzQ1Njc4OWFiY2RlZg==", "rounds": 1}))
    with pytest.raises(PasscodeError, match="weaker"):
        load_or_create_settings(path)


def test_shortcuts_to_other_files_are_not_locked(tmp_path: Path) -> None:
    make_data(tmp_path)
    (tmp_path / "editions" / "2026-01-06.json").symlink_to("/etc/hosts")
    assert lock_editions(PASSCODE, tmp_path) == 2


def test_the_sample_shared_with_the_phone_still_opens() -> None:
    """tests/app/lock.test.js opens the same file, so the two sides can't drift apart."""
    sample = json.loads((Path(__file__).parent / "samples" / "locked-file.json").read_text())
    settings = LockSettings(base64.b64decode(sample["salt"]), sample["rounds"])
    contents = unlock(
        base64.b64decode(sample["locked"]), sample["name"], make_key(sample["passcode"], settings)
    )
    assert json.loads(contents) == sample["contents"]
