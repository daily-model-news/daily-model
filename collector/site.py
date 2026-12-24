"""Puts the app and its locked editions together in one folder, ready to publish.

Run it with: python -m collector.site
It uses the passcode in DAILY_MODEL_PASSCODE, or asks for one.
"""

import hashlib
import json
import shutil
import sys
from pathlib import Path

from collector.lock import PasscodeError, load_or_create_salt, lock, make_key, read_passcode
from collector.settings import DATA_FOLDER

PROJECT_FOLDER = Path(__file__).parent.parent
APP_FOLDER = PROJECT_FOLDER / "web"
SITE_FOLDER = PROJECT_FOLDER / "site"
LOCK_SETTINGS_NAME = "lock.json"

# Design documents and type notes are for people working on the app, not for the phone.
LEFT_OUT = ("index.html", "reference.*", "mockup*")


def build_site(
    passcode: str, data_folder: Path = DATA_FOLDER, site_folder: Path = SITE_FOLDER
) -> None:
    if site_folder.exists():
        shutil.rmtree(site_folder)
    shutil.copytree(APP_FOLDER, site_folder, ignore=choose_left_out_files)
    app_files = sorted(
        path.relative_to(site_folder).as_posix()
        for path in site_folder.rglob("*")
        if path.is_file() and path.name != "service-worker.js"
    )
    fill_in_service_worker(site_folder, app_files)
    copy_locked_data(passcode, data_folder, site_folder / "data")


def copy_locked_data(passcode: str, data_folder: Path, locked_folder: Path) -> None:
    """Only locked copies reach the site. Readable editions stay in the data folder."""
    lock_settings = data_folder / LOCK_SETTINGS_NAME
    key = make_key(passcode, load_or_create_salt(lock_settings))
    for path in [data_folder / "archive.json", *(data_folder / "editions").glob("*.json")]:
        name = path.relative_to(data_folder).with_suffix(".locked").as_posix()
        locked_path = locked_folder / name
        locked_path.parent.mkdir(parents=True, exist_ok=True)
        locked_path.write_bytes(lock(path.read_bytes(), name, key))
    shutil.copy(lock_settings, locked_folder)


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
    try:
        build_site(read_passcode())
    except PasscodeError as problem:
        sys.exit(str(problem))
    print(f"Built the site in {SITE_FOLDER}")
