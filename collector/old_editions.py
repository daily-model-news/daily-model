"""Removes editions after a year, so the site and the phone's list never grow without end.

Stories saved on the phone are full copies, so they stay. Git's history also keeps old locked files.
"""

import json
from datetime import date, timedelta
from pathlib import Path

from collector.settings import KEEP_EDITIONS_DAYS, LOCKED_FOLDER_NAME


def remove_old_editions(data_folder: Path, today: date) -> int:
    """Removes both copies of each, and returns how many days went.

    The archive list must then be locked again.
    """
    oldest_kept = today - timedelta(days=KEEP_EDITIONS_DAYS)
    removed = set()
    folders = [data_folder / "editions", data_folder / LOCKED_FOLDER_NAME / "editions"]
    for path in [path for folder in folders for path in folder.glob("*")]:
        if is_before(path.stem, oldest_kept):
            path.unlink()
            removed.add(path.stem)
    if removed:
        archive_path = data_folder / "archive.json"
        archive = json.loads(archive_path.read_text())
        kept = [entry for entry in archive if entry["date"] not in removed]
        archive_path.write_text(json.dumps(kept, ensure_ascii=False, indent=2) + "\n")
    return len(removed)


def is_before(name: str, day: date) -> bool:
    """False for a file that isn't named after a day, so nothing unexpected is removed."""
    try:
        return date.fromisoformat(name) < day
    except ValueError:
        return False
