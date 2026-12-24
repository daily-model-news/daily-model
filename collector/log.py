"""Prints what the job is doing.

Logs on GitHub are public but the editions are locked, so story details are printed only
when the job runs on your own computer.
"""

import os


def note(message: str, private_detail: str = "") -> None:
    is_public = os.environ.get("GITHUB_ACTIONS") == "true"
    print(f"  {message}" if is_public or not private_detail else f"  {message}: {private_detail}")
