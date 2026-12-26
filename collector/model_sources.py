"""Downloads the public facts about models: Epoch AI's test results and models.dev's prices."""

import csv
import io
import json
import zipfile
from typing import Any

from collector.settings import (
    LARGEST_MODEL_DOWNLOAD_BYTES,
    MODEL_PRICES_URL,
    MODEL_SCORES_URL,
    TASK_GROUPS,
)
from collector.web import download_or_fail

Row = dict[str, str]

OVERALL_FILE = "eci_scores.csv"
NAMES_FILE = "model_metadata.csv"
LARGEST_FILE_BYTES = 20_000_000


def fetch_scores() -> dict[str, list[Row]]:
    """Returns the rows of each file the app uses, by the file's name."""
    return read_score_files(download_or_fail(MODEL_SCORES_URL, LARGEST_MODEL_DOWNLOAD_BYTES))


def read_score_files(content: bytes) -> dict[str, list[Row]]:
    """Reads the needed files from the download, without ever unpacking it onto the disk."""
    wanted = {OVERALL_FILE, NAMES_FILE} | {name for group in TASK_GROUPS for name in group.tests}
    files: dict[str, list[Row]] = {}
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        for entry in archive.infolist():
            name = entry.filename.rsplit("/", 1)[-1]
            if name in wanted and entry.file_size <= LARGEST_FILE_BYTES:
                text = archive.read(entry).decode("utf-8", "replace")
                files[name] = list(csv.DictReader(io.StringIO(text)))
    return files


def fetch_price_lists() -> dict[str, Any]:
    """Returns every seller's price list, by the seller's id."""
    contents = json.loads(download_or_fail(MODEL_PRICES_URL, LARGEST_MODEL_DOWNLOAD_BYTES))
    if not isinstance(contents, dict):
        raise ValueError("the price list has an unexpected shape")
    return contents
