"""Compares models using Epoch AI's test results. Nothing here uses the internet."""

import math
from dataclasses import dataclass
from typing import TypeVar

from collector.model_check import LARGEST_NUMBER, is_day, is_plain_text
from collector.model_sources import NAMES_FILE, OVERALL_FILE, Row
from collector.models import RankedGroup, RankedModel, RecordScore
from collector.settings import (
    COMPANIES,
    FEWEST_TESTS,
    MODELS_COMPARED,
    RECORDS_SINCE,
    TASK_GROUPS,
    TaskGroup,
)

# Epoch AI's word for models that only chosen customers may use, so they aren't compared.
LIMITED_ACCESS = "Other"


@dataclass
class ScoredModel:
    """One model, with Epoch AI's overall score."""

    name: str
    company: str
    is_open: bool
    overall: float
    date: str


Model = TypeVar("Model", ScoredModel, RankedModel)


def read_overall_scores(files: dict[str, list[Row]]) -> list[ScoredModel]:
    """Every model from a company the app covers, best first."""
    company_ids = {company.score_name: company.id for company in COMPANIES}
    models = []
    for row in files[OVERALL_FILE]:
        # A model made with a partner lists both companies, its own first.
        company = company_ids.get(row["Organization"].split(",")[0])
        overall = read_number(row["eci"])
        if not company or overall is None or row["Accessibility group"] == LIMITED_ACCESS:
            continue
        # One odd row must not stop the others from being updated.
        if overall > LARGEST_NUMBER or not (is_plain_text(row["Model"]) and is_day(row["date"])):
            continue
        is_open = row["Accessibility group"] == "Open weights"
        models.append(ScoredModel(row["Model"], company, is_open, overall, row["date"]))
    return sorted(models, key=lambda model: -model.overall)


def rank_groups(files: dict[str, list[Row]], models: list[ScoredModel]) -> list[RankedGroup]:
    versions = {row["model_version"]: row["model_group"] for row in files.get(NAMES_FILE, [])}
    return [rank_group(group, files, versions, models[:MODELS_COMPARED]) for group in TASK_GROUPS]


def rank_group(
    group: TaskGroup,
    files: dict[str, list[Row]],
    versions: dict[str, str],
    models: list[ScoredModel],
) -> RankedGroup:
    """Averages how often each model beats the others, since every test has its own scale."""
    results: dict[str, list[float]] = {model.name: [] for model in models}
    test_count = 0
    for file_name, column in group.tests.items():
        shares = shares_beaten(best_results(files.get(file_name, []), column, versions, results))
        test_count += bool(shares)
        for name, share in shares.items():
            results[name].append(share)

    ranked = [
        RankedModel(
            model.name,
            model.company,
            model.is_open,
            score=group_score(results[model.name]),
            tests=len(results[model.name]),
        )
        for model in models
        if len(results[model.name]) >= FEWEST_TESTS
    ]
    ranked.sort(key=lambda model: -model.score)
    too_new = [
        model.name for model in best_of_each(models) if len(results[model.name]) < FEWEST_TESTS
    ]
    return RankedGroup(
        group.id, group.name, group.covers, test_count, best_of_each(ranked), too_new
    )


def best_results(
    rows: list[Row], column: str, versions: dict[str, str], wanted: dict[str, list[float]]
) -> dict[str, float]:
    """Each model's best result. A model is often tested at several levels of effort."""
    best: dict[str, float] = {}
    for row in rows:
        version = row.get("Model version", "")
        name = versions.get(version, version)
        result = read_number(row.get(column, ""))
        if name in wanted and result is not None:
            best[name] = max(result, best.get(name, result))
    return best


def shares_beaten(results: dict[str, float]) -> dict[str, float]:
    """The percentage of the other models that each one beats. A tie counts as half."""
    others = len(results) - 1
    if others < 1:
        return {}
    return {
        name: 100
        * (
            sum(other < result for other in results.values())
            + (sum(other == result for other in results.values()) - 1) / 2
        )
        / others
        for name, result in results.items()
    }


def group_score(shares: list[float]) -> int:
    """The average, with one middling result added so that a few lucky tests can't win."""
    return round((sum(shares) + 50) / (len(shares) + 1))


def best_of_each(models: list[Model]) -> list[Model]:
    """The first model from each company, from a list that starts with the best."""
    first: dict[str, Model] = {}
    for model in models:
        first.setdefault(model.company, model)
    return list(first.values())


def list_records(models: list[ScoredModel]) -> list[RecordScore]:
    """The best score at the start, then every model that beat it."""
    records: list[RecordScore] = []
    for model in sorted(models, key=lambda item: (item.date, -item.overall)):
        if not model.date or (records and model.overall <= records[-1].overall):
            continue
        record = RecordScore(
            max(model.date, RECORDS_SINCE), model.name, model.company, round(model.overall, 1)
        )
        if records and records[-1].date == record.date:
            records.pop()
        records.append(record)
    return records


def read_number(text: str) -> float | None:
    try:
        number = float(text)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None
