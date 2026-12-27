"""Recognizes text shaped like a key or password.

The checks refuse to publish anything like that, so one odd name from the internet could stop
every later edition. Public files made from web pages leave such names out before they are saved.
This file needs no packages, because it runs where the passcode is.
"""

import re

# Written with brackets so that this file doesn't match its own pattern.
SECRET_SHAPE = re.compile(
    r"BEGIN [A-Z ]*PRIVATE KEY|sk[-]ant-|gh[pousr]_[A-Za-z0-9]{20}|github[_]pat_|AKIA[0-9A-Z]{16}"
)
PASSCODE_SETTING = "DAILY_MODEL_PASSCODE"


def looks_secret(text: str) -> bool:
    return PASSCODE_SETTING in text or bool(SECRET_SHAPE.search(text))
