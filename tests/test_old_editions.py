"""Editions leave after a year, and nothing else does."""

import json
from datetime import date, datetime, timedelta
from pathlib import Path

from collector import vault
from collector.edition import arrange_edition, save_edition
from collector.models import Link, Story
from collector.settings import KEEP_EDITIONS_DAYS, TIMEZONE

PASSCODE = "example words for tests only"


def test_locking_removes_editions_after_a_year(tmp_path: Path) -> None:
    today = datetime.now(TIMEZONE).date()
    days = [today - timedelta(days=age) for age in (0, KEEP_EDITIONS_DAYS - 1, 400, 900)]
    for day in days:
        stories = [Story(f"{day} {n}", [Link("A", f"https://a.com/{day}/{n}")]) for n in range(10)]
        save_edition(arrange_edition(day, stories, set(), []), tmp_path)
    vault.lock_editions(PASSCODE, tmp_path)
    odd_file = tmp_path / "locked" / "editions" / "notes.txt"
    odd_file.write_text("Not an edition.")

    vault.lock_and_tidy(PASSCODE, tmp_path)

    kept = {day.isoformat() for day in days[:2]}
    locked = tmp_path / "locked"
    assert {path.stem for path in (locked / "editions").glob("*.locked")} == kept
    assert odd_file.exists()
    # The phone's list must not offer a day that is gone.
    (tmp_path / "archive.json").unlink()
    vault.unlock_editions(PASSCODE, tmp_path)
    archive = json.loads((tmp_path / "archive.json").read_text())
    assert {entry["date"] for entry in archive} == kept
    assert all(date.fromisoformat(entry["date"]) <= today for entry in archive)
