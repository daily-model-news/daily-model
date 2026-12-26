"""Every day gets an edition: prepared the evening before, and never nearly empty."""

from datetime import date, datetime
from pathlib import Path

import pytest

import collector.__main__ as job
from collector.models import Link, Story
from collector.settings import FEWEST_STORIES, NEWS_MAX_AGES, TIMEZONE

DAY = date(2026, 1, 5)


def at(hour: int, day: int = 5) -> datetime:
    return datetime(2026, 1, day, hour, 17, tzinfo=TIMEZONE)


def test_the_evening_prepares_tomorrow_and_the_morning_fills_in_today() -> None:
    assert job.day_to_build(at(17, day=4)) == DAY
    assert job.day_to_build(at(21, day=4)) == DAY
    assert job.day_to_build(at(3)) == DAY
    assert job.day_to_build(at(9)) == DAY


def test_a_quiet_day_is_filled_with_older_news(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    tried: list[int] = []

    def gather(
        day: date, now: datetime, max_age_hours: int, printed_ids: set[str]
    ) -> tuple[list[Story], list[str]]:
        tried.append(max_age_hours)
        count = FEWEST_STORIES if max_age_hours == NEWS_MAX_AGES[-1] else 1
        links = [Link("News", f"https://news.com/{number}") for number in range(count)]
        return [Story(headline=link.url, links=[link]) for link in links], []

    monkeypatch.setattr(job, "DATA_FOLDER", tmp_path)
    monkeypatch.setattr(job, "gather_stories", gather)
    assert job.build_edition(DAY, at(4)) == 0
    assert tried == list(NEWS_MAX_AGES)
    assert (tmp_path / "editions" / "2026-01-05.json").exists()


@pytest.mark.parametrize(
    ("now", "has_edition", "result"),
    [(at(17, day=4), False, 0), (at(4), False, 0), (at(9), False, 1), (at(9), True, 0)],
)
def test_no_news_at_all_fails_only_when_the_edition_is_due(
    now: datetime,
    has_edition: bool,
    result: int,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(job, "DATA_FOLDER", tmp_path)
    monkeypatch.setattr(job, "gather_stories", lambda *details: ([], []))
    if has_edition:
        (tmp_path / "editions").mkdir()
        (tmp_path / "editions" / "2026-01-05.json").write_text("{}")
    assert job.build_edition(DAY, now) == result
