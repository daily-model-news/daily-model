"""Puts the app and its locked editions together in one folder, ready to publish.

Run it with: python -m collector.site
It needs no passcode, because collector/vault.py has already locked the editions.
"""

import hashlib
import json
import shutil
from dataclasses import asdict
from pathlib import Path

from collector.model_check import ReportError, read_report, report_path
from collector.settings import DATA_FOLDER
from collector.vault import LOCKED_FOLDER_NAME

PROJECT_FOLDER = Path(__file__).parent.parent
APP_FOLDER = PROJECT_FOLDER / "web"
SITE_FOLDER = PROJECT_FOLDER / "site"

# Design documents and type notes are for people working on the app, not for the phone.
LEFT_OUT = ("index.html", "reference.*")


def build_site(data_folder: Path = DATA_FOLDER, site_folder: Path = SITE_FOLDER) -> None:
    if site_folder.exists():
        shutil.rmtree(site_folder)
    shutil.copytree(APP_FOLDER, site_folder, ignore=choose_left_out_files)
    app_files = sorted(
        path.relative_to(site_folder).as_posix()
        for path in site_folder.rglob("*")
        if path.is_file() and path.name != "service-worker.js"
    )
    fill_in_service_worker(site_folder, app_files)
    # Only locked copies are taken. Readable editions stay in the data folder.
    shutil.copytree(data_folder / LOCKED_FOLDER_NAME, site_folder / "data")
    publish_model_report(data_folder, site_folder)


def publish_model_report(data_folder: Path, site_folder: Path) -> None:
    """Writes out only what passed the checks, rather than copying a file from the internet."""
    try:
        report = read_report(report_path(data_folder))
    except ReportError as problem:
        print(f"The Models tab was left out: {problem}")
        return
    (site_folder / "data" / "models.json").write_text(json.dumps(asdict(report)) + "\n")


def choose_left_out_files(folder: str, names: list[str]) -> set[str]:
    left_out = {name for name in names if name.endswith(".d.ts") or name.startswith(".")}
    if Path(folder).name == "design":
        left_out |= shutil.ignore_patterns(*LEFT_OUT)(folder, names)
    return left_out


def fill_in_service_worker(site_folder: Path, app_files: list[str]) -> None:
    """Gives each version of the app its own name, made from the contents of its files."""
    fingerprint = hashlib.sha256()
    for name in app_files:
        fingerprint.update(name.encode() + (site_folder / name).read_bytes())
    worker = site_folder / "service-worker.js"
    contents = worker.read_text()
    fingerprint.update(contents.encode())
    contents = contents.replace("__VERSION__", fingerprint.hexdigest()[:12])
    worker.write_text(contents.replace("['__APP_FILES__']", json.dumps(["./", *app_files])))


if __name__ == "__main__":
    build_site()
    print(f"Built the site in {SITE_FOLDER}")
