"""Decides whether a saved report about models is fit to publish.

The report is made from internet pages and published without a lock, so nothing about it is
trusted. This file needs no packages, because it runs where the passcode is.

Run it with: python -m collector.model_check some/folder
It copies the report in that folder to the data folder, but only if it is fit.
"""

import json
import re
import sys
from dataclasses import asdict, fields, is_dataclass
from datetime import date
from pathlib import Path
from types import UnionType
from typing import Any, get_args, get_origin, get_type_hints

from collector.models import ModelReport
from collector.secret_shapes import looks_secret
from collector.settings import COMPANIES, DATA_FOLDER

LARGEST_REPORT_BYTES = 200_000
SAFE_TEXT = re.compile(r"[\w .,:()+&/’'-]{1,80}")
FEWEST_COMPANIES = 5
# No score, price or number of tests comes near this. A huge one would freeze the charts.
LARGEST_NUMBER = 1_000


class ReportError(Exception):
    """The report isn't fit to publish."""


def main() -> int:
    """Used after a sealed container has made a new report, so nothing in it is copied as is."""
    try:
        report = read_report(Path(sys.argv[1]) / "models.json")
    except ReportError as problem:
        print(f"The Models tab keeps its last good facts: {problem}")
        return 0
    save_report(report, report_path(DATA_FOLDER))
    print(f"The Models tab has facts from {report.updated}")
    return 0


def report_path(data_folder: Path) -> Path:
    return data_folder / "models" / "models.json"


def read_report(path: Path) -> ModelReport:
    """Opens a saved report, trusting nothing about it."""
    try:
        if path.is_symlink() or not path.is_file() or path.stat().st_size > LARGEST_REPORT_BYTES:
            raise ReportError("the report is not an ordinary file")
        return check_report(json.loads(path.read_text()))
    except (OSError, ValueError, RecursionError, OverflowError) as problem:
        raise ReportError("the report can't be read") from problem


def save_report(report: ModelReport, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(asdict(report), ensure_ascii=False, indent=2) + "\n")


def check_report(contents: Any) -> ModelReport:
    """Accepts exactly the expected shape, with plain text and enough companies."""
    report: ModelReport = check_value(contents, ModelReport)
    known = {company.id for company in COMPANIES}
    named = [model.company for group in report.groups for model in group.ranked]
    named += [model.company for model in report.priced]
    named += [record.company for record in report.best_records + report.open_records]
    named += [model.company for model in report.newest]
    if not known.issuperset(named):
        raise ReportError("the report names an unknown company")
    dated = report.best_records + report.open_records + report.newest
    if not all(is_day(day) for day in [report.updated, *(item.date for item in dated)]):
        raise ReportError("the report has something other than a day as a date")
    if len(report.priced) < FEWEST_COMPANIES or not report.best_records or not report.open_records:
        raise ReportError("the report is nearly empty")
    if any(len(group.ranked) < FEWEST_COMPANIES for group in report.groups):
        raise ReportError("a group of tasks is nearly empty")
    return report


def is_plain_text(text: str) -> bool:
    return bool(SAFE_TEXT.fullmatch(text)) and not looks_secret(text)


def is_day(text: str) -> bool:
    """True for a real day written like 2026-12-25."""
    try:
        return date.fromisoformat(text).isoformat() == text
    except ValueError:
        return False


def check_value(value: Any, expected: Any) -> Any:
    """Rebuilds a value from its type notes, refusing anything they don't describe."""
    if get_origin(expected) is list and isinstance(value, list):
        return [check_value(item, get_args(expected)[0]) for item in value]
    if isinstance(expected, UnionType):
        return None if value is None else check_value(value, get_args(expected)[0])
    if is_dataclass(expected) and isinstance(expected, type) and isinstance(value, dict):
        kinds = get_type_hints(expected)
        if set(value) != {item.name for item in fields(expected)}:
            raise ReportError(f"{expected.__name__} has unexpected parts")
        return expected(**{name: check_value(part, kinds[name]) for name, part in value.items()})
    if expected is float and type(value) in (int, float) and 0 <= value <= LARGEST_NUMBER:
        return float(value)
    is_fit = {
        int: type(value) is int and 0 <= value <= LARGEST_NUMBER,
        bool: type(value) is bool,
        str: isinstance(value, str) and is_plain_text(value),
    }
    if is_fit.get(expected):
        return value
    raise ReportError(f"a value is not a proper {getattr(expected, '__name__', expected)}")


if __name__ == "__main__":
    sys.exit(main())
