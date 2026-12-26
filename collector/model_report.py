"""Updates the Models tab. Run it with: python -m collector.model_report

It needs no AI and no passcode. If a source is down or its files have changed shape, nothing is
saved, and the app keeps the last good copy.
"""

import sys
from dataclasses import asdict
from datetime import date, datetime
from pathlib import Path
from typing import Any

from collector.model_check import ReportError, check_report, read_report, report_path, save_report
from collector.model_prices import (
    list_newest,
    mark_open,
    match_listings,
    price_leaders,
    read_listings,
)
from collector.model_scores import list_records, rank_groups, read_overall_scores
from collector.model_sources import fetch_price_lists, fetch_scores
from collector.models import ModelReport
from collector.settings import DATA_FOLDER, TIMEZONE


def main() -> int:
    today = datetime.now(TIMEZONE).date()
    report = make_report(fetch_scores(), fetch_price_lists(), today)
    path = report_path(DATA_FOLDER)
    if path.exists() and same_facts(path, report):
        print("The Models tab is already up to date")
        return 0
    save_report(report, path)
    print(f"Updated the Models tab: {len(report.priced)} prices, {len(report.newest)} new models")
    return 0


def make_report(
    scores: dict[str, list[dict[str, str]]], price_lists: dict[str, Any], today: date
) -> ModelReport:
    models = read_overall_scores(scores)
    listings = read_listings(price_lists)
    found = match_listings(models, listings)
    mark_open(models, found)
    report = ModelReport(
        updated=today.isoformat(),
        groups=rank_groups(scores, models),
        priced=price_leaders(models, found),
        best_records=list_records(models),
        open_records=list_records([model for model in models if model.is_open]),
        newest=list_newest(listings, today),
    )
    # Reading it back applies the same rules as publishing does.
    return check_report(asdict(report))


def same_facts(path: Path, report: ModelReport) -> bool:
    """Ignores the date, so a day without changes saves nothing."""
    try:
        saved = asdict(read_report(path))
    except ReportError:
        return False
    return saved | {"updated": ""} == asdict(report) | {"updated": ""}


if __name__ == "__main__":
    sys.exit(main())
