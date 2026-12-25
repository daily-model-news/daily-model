"""Keeps every explanation short, plain and safe, whoever wrote it."""

import json
import re
from collections import Counter
from datetime import date

from collector.new_names import GLOSSARY_FILE

GLOSSARY = json.loads(GLOSSARY_FILE.read_text())
FIELDS = {"name", "kind", "finds", "explains", "checked"}


def test_every_entry_has_the_right_shape() -> None:
    for entry in GLOSSARY:
        assert set(entry) - {"isFamiliar"} == FIELDS, entry["name"]
        assert entry["kind"] in {"term", "product", "company", "topic"}, entry["name"]
        assert entry["finds"], entry["name"]
        assert date.fromisoformat(entry["checked"]), entry["name"]


def test_explanations_are_short_and_plain() -> None:
    for entry in GLOSSARY:
        assert 30 <= len(entry["explains"]) <= 180, entry["name"]
        assert entry["explains"].endswith("."), entry["name"]
        assert not re.search(r"https?:|www\.|[<>{}]", entry["name"] + entry["explains"]), entry[
            "name"
        ]


def test_each_wording_belongs_to_one_entry() -> None:
    counts = Counter(wording for entry in GLOSSARY for wording in entry["finds"])
    assert [wording for wording, count in counts.items() if count > 1] == []
    # The app looks for these keyboard characters, and finds the printed kinds as well.
    assert not [wording for wording in counts if "’" in wording or "‑" in wording]


def test_entries_are_in_alphabetical_order() -> None:
    names = [entry["name"].lower() for entry in GLOSSARY]
    assert names == sorted(names)
