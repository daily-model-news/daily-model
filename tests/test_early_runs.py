"""Runs just after midnight may find little news, which isn't a failure yet."""

from datetime import datetime
from pathlib import Path

import pytest

import collector.__main__ as job
from collector.settings import TIMEZONE


@pytest.mark.parametrize(
    ("hour", "has_edition", "result"), [(0, False, 0), (12, False, 1), (12, True, 0)]
)
def test_too_little_news_fails_only_when_the_edition_is_due(
    hour: int, has_edition: bool, result: int, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(job, "DATA_FOLDER", tmp_path)
    monkeypatch.setattr(job, "fetch_latest_issue", lambda today: None)
    monkeypatch.setattr(job, "fetch_all_feeds", lambda now, printed_ids: ([], []))
    if has_edition:
        (tmp_path / "editions").mkdir()
        (tmp_path / "editions" / "2026-01-05.json").write_text("{}")
    assert job.build_edition(datetime(2026, 1, 5, hour, 17, tzinfo=TIMEZONE)) == result
