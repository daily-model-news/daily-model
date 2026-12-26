"""Locks files with a passcode, so the public site holds nothing readable.

The passcode is turned into a key by a deliberately slow calculation (PBKDF2), which makes
guessing expensive. The key then locks each file (AES-GCM). web/lock.js does the same steps
in reverse on the phone, so any change here must be made there too.
"""

import base64
import gzip
import json
import os
import re
import sys
import unicodedata
from dataclasses import dataclass
from getpass import getpass
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.hashes import SHA256
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

from collector.secret_shapes import PASSCODE_SETTING

# Anyone can download the locked files and guess for as long as they like, so a short
# code such as a 4-digit PIN would give no real protection.
SHORTEST_PASSCODE = 16
FEWEST_DIFFERENT_CHARACTERS = 8

# Never lower this. The phone refuses fewer rounds, because they make guessing cheaper.
KEY_ROUNDS = 600_000
KEY_BYTES = 32
SALT_BYTES = 16
NONCE_BYTES = 12


class PasscodeError(Exception):
    """Raised when there is no usable passcode, so nothing is built unlocked."""


def read_passcode() -> str:
    """Uses the secret setting if there is one. Otherwise asks, without showing the typing."""
    passcode = os.environ.get(PASSCODE_SETTING, "")
    if not passcode:
        passcode = ask("Your passcode (nothing shows as you type): ")
    return check_length(passcode)


def read_new_passcode() -> str:
    """Asks twice, because a hidden typing mistake would lock the reader out."""
    passcode = check_strength(ask("New passcode (nothing shows as you type): "))
    if tidy(ask("The same passcode again: ")) != tidy(passcode):
        raise PasscodeError("Those didn't match, so nothing was changed.")
    return passcode


def ask(question: str) -> str:
    if not sys.stdin.isatty():
        raise PasscodeError(f"No passcode was given. Add it as a secret named {PASSCODE_SETTING}.")
    return getpass(question)


def check_length(passcode: str) -> str:
    if len(tidy(passcode)) < SHORTEST_PASSCODE:
        raise PasscodeError(
            f"Use at least {SHORTEST_PASSCODE} characters. Five words chosen at random work well."
        )
    return passcode


def check_strength(passcode: str) -> str:
    """Refuses long passcodes that are still easy to guess, such as one word repeated."""
    text = check_length(passcode)
    if len(set(tidy(text))) < FEWEST_DIFFERENT_CHARACTERS or tidy(text).isdigit():
        raise PasscodeError("That's too easy to guess. Use five words chosen at random.")
    return text


def tidy(passcode: str) -> str:
    """Forgives stray spaces and different ways of typing the same accented letter."""
    return re.sub(r"[ \t\r\n]+", " ", unicodedata.normalize("NFKC", passcode)).strip(" ")


@dataclass(frozen=True)
class LockSettings:
    """What the phone needs, besides the passcode, to make the same key. None of it is secret."""

    salt: bytes
    rounds: int


def load_or_create_settings(path: Path) -> LockSettings:
    """These are kept between builds, because new ones would sign the phone out."""
    if path.exists():
        saved = json.loads(path.read_text())
        settings = LockSettings(base64.b64decode(saved["salt"]), saved["rounds"])
        if settings.rounds < KEY_ROUNDS:
            raise PasscodeError("The lock settings are weaker than this version allows.")
        return settings
    settings = LockSettings(os.urandom(SALT_BYTES), KEY_ROUNDS)
    contents = {"salt": base64.b64encode(settings.salt).decode(), "rounds": settings.rounds}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(contents, indent=2) + "\n")
    return settings


def make_key(passcode: str, settings: LockSettings) -> bytes:
    calculation = PBKDF2HMAC(
        algorithm=SHA256(), length=KEY_BYTES, salt=settings.salt, iterations=settings.rounds
    )
    return calculation.derive(tidy(passcode).encode())


def lock(contents: bytes, name: str, key: bytes) -> bytes:
    """Compresses and locks a file. Its name is sealed in, so files can't be swapped."""
    nonce = os.urandom(NONCE_BYTES)
    return nonce + AESGCM(key).encrypt(nonce, gzip.compress(contents), name.encode())


def unlock(locked: bytes, name: str, key: bytes) -> bytes:
    """Raises cryptography.exceptions.InvalidTag for a wrong key or an altered file."""
    nonce, contents = locked[:NONCE_BYTES], locked[NONCE_BYTES:]
    return gzip.decompress(AESGCM(key).decrypt(nonce, contents, name.encode()))
