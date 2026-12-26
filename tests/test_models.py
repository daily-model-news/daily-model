"""The Models tab's facts: scoring, prices, and refusing anything unfit to publish."""

import io
import json
import re
import zipfile
from datetime import date
from pathlib import Path
from typing import Any

import pytest

from collector.model_check import ReportError, check_report, main, read_report, report_path
from collector.model_prices import (
    list_newest,
    match_listings,
    plain_name,
    price_leaders,
    read_listings,
)
from collector.model_report import same_facts
from collector.model_scores import (
    ScoredModel,
    group_score,
    list_records,
    rank_groups,
    read_overall_scores,
    shares_beaten,
)
from collector.model_sources import NAMES_FILE, OVERALL_FILE, read_score_files
from collector.settings import COMPANIES, TASK_GROUPS

PROJECT = Path(__file__).parent.parent
# A copy that never changes, so new facts from the internet can't fail a test and stop the news.
SAMPLE = PROJECT / "tests" / "samples" / "models.json"
TODAY = date(2026, 1, 20)


@pytest.fixture
def report() -> dict[str, Any]:
    contents: dict[str, Any] = json.loads(SAMPLE.read_text())
    return contents


def model(name: str, overall: float, company: str = "openai", day: str = "2026-01-05") -> Any:
    return ScoredModel(name, company, False, overall, day)


def overall_row(name: str, organization: str, score: str, access: str = "Closed weights") -> Any:
    return {
        "Model": name,
        "Organization": organization,
        "eci": score,
        "date": "2026-01-05",
        "Accessibility group": access,
    }


def offer(model_id: str, name: str, written: float, day: str = "2026-01-10") -> dict[str, Any]:
    return {
        "canonical_model_id": model_id,
        "name": name,
        "release_date": day,
        "open_weights": False,
        "modalities": {"output": ["text"]},
        "cost": {"input": 1, "output": written},
    }


def sold_by(**sellers: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        seller: {"models": {str(number): entry for number, entry in enumerate(offers)}}
        for seller, offers in sellers.items()
    }


def test_only_the_needed_files_are_read_from_the_download() -> None:
    content = io.BytesIO()
    with zipfile.ZipFile(content, "w") as archive:
        archive.writestr(f"folder/{OVERALL_FILE}", "Model,eci\nAda,150\n")
        archive.writestr("../../escape.csv", "Model\nBad\n")
    files = read_score_files(content.getvalue())
    assert files == {OVERALL_FILE: [{"Model": "Ada", "eci": "150"}]}


def test_models_nobody_can_use_are_left_out_and_partners_count_for_the_first_company() -> None:
    rows = [
        overall_row("Ada", "OpenAI", "150"),
        overall_row("Secret", "OpenAI", "190", access="Other"),
        overall_row("Unknown", "Somebody", "180"),
        overall_row("Broken", "OpenAI", "not a number"),
        overall_row("Shared", "Mistral AI,Nvidia", "160", access="Open weights"),
    ]
    models = read_overall_scores({OVERALL_FILE: rows})
    assert [(item.name, item.company, item.is_open) for item in models] == [
        ("Shared", "mistral", True),
        ("Ada", "openai", False),
    ]


def test_a_score_is_how_often_a_model_beats_the_others() -> None:
    assert shares_beaten({"a": 3, "b": 2, "c": 2, "d": 1}) == {
        "a": 100,
        "b": 50,
        "c": 50,
        "d": 0,
    }
    # A model that won two tests must not outrank one that won nearly every one of six.
    assert group_score([100, 100]) < group_score([97] * 6)


def test_groups_use_each_models_best_result_and_name_those_without_enough_tests() -> None:
    first, second = list(TASK_GROUPS[0].tests.items())[:2]
    files = {
        NAMES_FILE: [{"model_version": "ada_high", "model_group": "Ada"}],
        first[0]: [
            {"Model version": "ada_high", first[1]: "9"},
            {"Model version": "Ada", first[1]: "1"},
            {"Model version": "Bea", first[1]: "5"},
            {"Model version": "New", first[1]: "10"},
        ],
        second[0]: [
            {"Model version": "Ada", second[1]: "9"},
            {"Model version": "Bea", second[1]: "5"},
        ],
    }
    models = [model("New", 170, "google"), model("Ada", 160), model("Bea", 150, "meta")]
    group = rank_groups(files, models)[0]
    assert [(item.name, item.tests) for item in group.ranked] == [("Ada", 2), ("Bea", 2)]
    assert group.too_new == ["New"]
    assert group.test_count == 2


def test_records_list_only_models_that_beat_everything_before() -> None:
    models = [
        model("Old", 140, day="2024-05-01"),
        model("Better", 150, day="2025-03-01"),
        model("Worse", 145, day="2025-04-01"),
        model("Best", 160, day="2025-05-01"),
    ]
    assert [(item.date, item.name) for item in list_records(models)] == [
        ("2025-01-01", "Old"),
        ("2025-03-01", "Better"),
        ("2025-05-01", "Best"),
    ]


def test_the_makers_own_price_is_used_and_another_sellers_is_labelled() -> None:
    lists = sold_by(
        openai=[offer("openai/ada-1", "Ada 1", 10)],
        shop=[offer("openai/ada-1", "Ada 1", 7), offer("google/bea-1", "Bea 1", 3)],
        plan=[offer("google/bea-1", "Bea 1", 0)],  # covered by a subscription, so not a price
    )
    models = [model("Ada-1 Preview", 160), model("Bea 1", 150, "google")]
    priced = price_leaders(models, match_listings(models, read_listings(lists)))
    assert [(item.written_price, item.is_makers_price) for item in priced] == [
        (10, True),
        (3, False),
    ]


def test_the_same_name_is_recognized_however_it_is_written() -> None:
    assert plain_name("Qwen4-Max") == plain_name("Qwen 4 Max")
    assert plain_name("Tencent Hy4") == plain_name("hy4-preview")
    assert plain_name("GPT-6.3 Astra") != plain_name("GPT-6.3 Astra Mini")


def test_new_models_leave_out_versions_old_releases_and_rare_listings() -> None:
    ada, fast = offer("openai/ada-2", "Ada 2", 9), offer("openai/ada-2-x", "Ada 2 Extra", 9)
    old = offer("openai/ada-1", "Ada 1", 9, day="2025-01-01")
    lists = sold_by(**{f"shop{number}": [ada, fast, old] for number in range(4)})
    lists |= sold_by(rare=[offer("openai/odd", "Odd", 9)])
    assert [item.name for item in list_newest(read_listings(lists), TODAY)] == ["Ada 2"]


def test_a_day_without_changes_saves_nothing(report: dict[str, Any], tmp_path: Path) -> None:
    path = tmp_path / "models.json"
    path.write_text(json.dumps(report))
    checked = check_report(report)
    checked.updated = "2030-01-01"
    assert same_facts(path, checked)
    checked.newest.pop()
    assert not same_facts(path, checked)


def test_anything_unexpected_in_the_report_is_refused(report: dict[str, Any]) -> None:
    check_report(report)
    name = report["priced"][0]
    for part, value in [
        ("name", "<script>alert(1)</script>"),
        ("name", "x" * 200),
        ("company", "unknown"),
        ("written_price", "20"),
        ("written_price", float("nan")),
        ("written_price", 10**400),
        ("overall", 1e9),
        ("name", "AKIA" + "A" * 16),
        ("name", "DAILY_MODEL_PASSCODE"),
        ("is_open", 1),
    ]:
        original = name[part]
        name[part] = value
        with pytest.raises(ReportError):
            check_report(report)
        name[part] = original
    with pytest.raises(ReportError):
        check_report(report | {"passcode": "extra"})
    with pytest.raises(ReportError):
        check_report(report | {"priced": []})


def test_only_real_days_are_accepted_as_dates(report: dict[str, Any]) -> None:
    report["newest"][0]["date"] = "2026-02-30"
    with pytest.raises(ReportError):
        check_report(report)


@pytest.mark.parametrize("contents", ["[" * 100_000, "{", "", "[]", '{"updated": ' + "9" * 5_000])
def test_a_damaged_report_is_refused_without_a_crash(contents: str, tmp_path: Path) -> None:
    path = tmp_path / "models.json"
    path.write_text(contents)
    with pytest.raises(ReportError):
        read_report(path)


def test_a_new_report_replaces_the_old_one_only_if_it_is_fit(
    report: dict[str, Any], tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    new, data = tmp_path / "new", tmp_path / "data"
    new.mkdir()
    monkeypatch.setattr("collector.model_check.DATA_FOLDER", data)
    monkeypatch.setattr("sys.argv", ["model_check", str(new)])
    (new / "models.json").write_text(json.dumps(report))
    (new / "models.json").chmod(0o444)
    assert main() == 0
    assert json.loads(report_path(data).read_text()) == report
    (new / "models.json").chmod(0o000)
    assert main() == 0
    assert json.loads(report_path(data).read_text()) == report


def test_one_odd_entry_does_not_stop_the_others() -> None:
    good = offer("openai/ada-2", "Ada 2", 9)
    odd: list[Any] = [
        ["a list"],
        offer("openai/ada-9", "Ada 9 [beta]", 9),
        offer("openai/ada-8", "AKIA" + "A" * 16, 9),
        offer("openai/ada-7", "Ada 7", 9, day="soon"),
        good | {"modalities": None},
        good | {"canonical_model_id": 5},
        good | {"cost": "free"},
    ]
    lists = sold_by(**{f"shop{number}": [good, *odd] for number in range(4)})
    assert [item.name for item in read_listings(lists)] == ["Ada 2"]
    rows = [overall_row("Ada [x]", "OpenAI", "150"), overall_row("Ada 2", "OpenAI", "150")]
    rows.append(overall_row("Ada 3", "OpenAI", "1000000000"))
    assert [item.name for item in read_overall_scores({OVERALL_FILE: rows})] == ["Ada 2"]


def test_a_shortcut_to_another_file_is_never_published(
    report: dict[str, Any], tmp_path: Path
) -> None:
    (tmp_path / "private.json").write_text(json.dumps(report))
    (tmp_path / "models.json").symlink_to(tmp_path / "private.json")
    with pytest.raises(ReportError):
        read_report(tmp_path / "models.json")


def test_the_app_knows_every_company() -> None:
    names = (PROJECT / "web" / "interests.js").read_text()
    symbols = (PROJECT / "web" / "design" / "company-symbols.js").read_text()
    for company in COMPANIES:
        assert f"id: '{company.id}'" in names, company.name
        assert re.search(rf"^  {company.id}: ", symbols, re.M), company.name
