"""Keeps the locked copies of every edition in data/locked/, the only copies ever shared.

Run it with one of:
  python -m collector.vault lock     lock new editions, using the current passcode
  python -m collector.vault unlock   make readable copies on this computer
  python -m collector.vault change   lock everything again with a new passcode
"""

import argparse
import sys
from datetime import datetime
from pathlib import Path

from cryptography.exceptions import InvalidTag

from collector.lock import (
    PasscodeError,
    load_or_create_settings,
    lock,
    make_key,
    read_new_passcode,
    read_passcode,
    unlock,
)
from collector.old_editions import remove_old_editions
from collector.settings import DATA_FOLDER, LOCKED_FOLDER_NAME, TIMEZONE


def lock_editions(passcode: str, data_folder: Path = DATA_FOLDER) -> int:
    """Locks what is new or changed, and returns how many files that was.

    Unchanged files are left alone. Locking them again would look like a change to git,
    and its history would grow by the whole archive every day.
    """
    check_nothing_is_missing(data_folder)
    key = open_vault(passcode, data_folder)
    changed = 0
    for path, name in readable_files(data_folder):
        locked_path = data_folder / LOCKED_FOLDER_NAME / name
        contents = path.read_bytes()
        if locked_path.exists() and unlock(locked_path.read_bytes(), name, key) == contents:
            continue
        write_locked(locked_path, lock(contents, name, key))
        changed += 1
    return changed


def lock_and_tidy(passcode: str, data_folder: Path = DATA_FOLDER) -> int:
    changed = lock_editions(passcode, data_folder)
    # Only after locking, which proves that the passcode is right.
    if removed := remove_old_editions(data_folder, datetime.now(TIMEZONE).date()):
        print(f"Removed {removed} editions more than a year old")
        changed += lock_editions(passcode, data_folder)  # the list of editions is shorter now
    return changed


def unlock_editions(passcode: str, data_folder: Path = DATA_FOLDER) -> int:
    """Makes a readable copy of every locked file, and returns how many there were."""
    key = open_vault(passcode, data_folder)
    locked_paths = list(locked_files(data_folder))
    for locked_path, name in locked_paths:
        path = data_folder / Path(name).with_suffix(".json")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(unlock(locked_path.read_bytes(), name, key))
    return len(locked_paths)


def change_passcode(new_passcode: str, data_folder: Path = DATA_FOLDER) -> int:
    check_nothing_is_missing(data_folder)
    key = make_key(new_passcode, load_or_create_settings(settings_path(data_folder)))
    files = readable_files(data_folder)
    for path, name in files:
        locked_path = data_folder / LOCKED_FOLDER_NAME / name
        write_locked(locked_path, lock(path.read_bytes(), name, key))
    return len(files)


def open_vault(passcode: str, data_folder: Path) -> bytes:
    """Returns the key, after making sure it fits the editions that are already locked."""
    key = make_key(passcode, load_or_create_settings(settings_path(data_folder)))
    for locked_path, name in locked_files(data_folder):
        try:
            unlock(locked_path.read_bytes(), name, key)
        except InvalidTag as problem:
            raise PasscodeError(
                "That passcode doesn't match the locked editions, so nothing was changed."
            ) from problem
    return key


def check_nothing_is_missing(data_folder: Path) -> None:
    """Without this, a computer holding only some editions would shorten the archive."""
    for _, name in locked_files(data_folder):
        if not (data_folder / Path(name).with_suffix(".json")).exists():
            raise PasscodeError(
                "Some editions have no readable copy here. Run the unlock command first."
            )


def readable_files(data_folder: Path) -> list[tuple[Path, str]]:
    paths = [data_folder / "archive.json", *sorted((data_folder / "editions").glob("*.json"))]
    # The collector never makes shortcuts, so one could only be an attempt to read another file.
    return [
        (path, path.relative_to(data_folder).with_suffix(".locked").as_posix())
        for path in paths
        if not path.is_symlink()
    ]


def locked_files(data_folder: Path) -> list[tuple[Path, str]]:
    folder = data_folder / LOCKED_FOLDER_NAME
    return [
        (path, path.relative_to(folder).as_posix()) for path in sorted(folder.rglob("*.locked"))
    ]


def settings_path(data_folder: Path) -> Path:
    return data_folder / LOCKED_FOLDER_NAME / "lock.json"


def write_locked(path: Path, contents: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(contents)


def main() -> None:
    parser = argparse.ArgumentParser(description="Locks and unlocks the editions.")
    parser.add_argument("action", choices=["lock", "unlock", "change"])
    action = parser.parse_args().action
    try:
        if action == "lock":
            print(f"Locked {lock_and_tidy(read_passcode())} new or changed files")
        elif action == "unlock":
            print(f"Unlocked {unlock_editions(read_passcode())} files")
        else:
            print(f"Locked {change_passcode(read_new_passcode())} files with the new passcode")
    except PasscodeError as problem:
        sys.exit(str(problem))


if __name__ == "__main__":
    main()
