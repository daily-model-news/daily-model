"""Arranges stories into an edition, and keeps the archive of past editions."""

import hashlib
import json
from dataclasses import asdict
from datetime import date, timedelta
from pathlib import Path
from typing import Any

from collector.links import main_link
from collector.models import Edition, Story
from collector.settings import (
    FEWEST_STORIES,
    REPEAT_CHECK_DAYS,
    STORIES_BEYOND_TLDR,
    TOPIC,
)
from collector.text import shorten

LONGEST_TEASER = 170


class EditionTooSmallError(Exception):
    """Raised instead of replacing a good edition with a nearly empty one."""


def link_id(url: str) -> str:
    return hashlib.sha256(url.encode()).hexdigest()[:12]


def story_id(story: Story) -> str:
    """A short code made from the story's address, so it is the same on every run."""
    return link_id(main_link(story).url)


def arrange_edition(
    today: date, stories: list[Story], printed_ids: set[str], unavailable_sources: list[str]
) -> Edition:
    """Ranks stories and picks the lead."""
    for story in stories:
        story.id = story_id(story)
        story.teaser = shorten(story.summary, LONGEST_TEASER)
    fresh = [story for story in stories if story.id not in printed_ids]

    big = [story for story in fresh if story.is_big]
    from_tldr = [story for story in fresh if story.is_from_tldr and not story.is_big]
    others = [story for story in fresh if not story.is_from_tldr]
    # News covered by several sources matters more. After that, every source gets its
    # newest story in before any source gets a second.
    others.sort(key=lambda story: (-len(story.links), story.place_in_feed))
    ranked = big + from_tldr + others[:STORIES_BEYOND_TLDR]

    if len(ranked) < FEWEST_STORIES:
        raise EditionTooSmallError(f"Only {len(ranked)} new stories were found")

    # A picture makes the best front page, from a big story if any has one.
    lead = next((story for story in [*big, *ranked] if story.picture), ranked[0])
    return Edition(
        date=today,
        stories=ranked,
        lead_id=lead.id,
        unavailable_sources=unavailable_sources,
    )


def recently_printed_ids(data_folder: Path, today: date) -> set[str]:
    """Ids printed on earlier days. Today is left out, so today's edition can be rebuilt.

    Every source of a discussion counts, or tomorrow another one would bring it back. For other
    stories that would let one wrongly combined story hide its sources' news for days.
    """
    printed: set[str] = set()
    for days_ago in range(1, REPEAT_CHECK_DAYS + 1):
        path = edition_path(data_folder, today - timedelta(days=days_ago))
        if path.exists():
            for story in json.loads(path.read_text())["stories"]:
                printed.add(story["id"])
                if not story.get("has_many_voices"):  # older editions don't say
                    continue
                # TLDR's issue page is shared by all of its stories.
                links = [link for link in story["links"] if link["name"] != "TLDR AI"]
                printed.update(link_id(link["url"]) for link in links)
    return printed


def is_poorer_than_saved(edition: Edition, data_folder: Path) -> bool:
    """True when today's saved edition has more from TLDR, which was probably down this time."""
    path = edition_path(data_folder, edition.date)
    if not path.exists():
        return False
    saved = json.loads(path.read_text())["stories"]
    count_saved = sum(story["is_from_tldr"] for story in saved)
    return count_saved > sum(story.is_from_tldr for story in edition.stories)


def edition_path(data_folder: Path, day: date) -> Path:
    return data_folder / "editions" / f"{day.isoformat()}.json"


def save_edition(edition: Edition, data_folder: Path) -> Path:
    """Saves the edition, then lists it in the archive."""
    path = edition_path(data_folder, edition.date)
    contents = asdict(edition) | {"date": edition.date.isoformat(), "topic": TOPIC}
    write_json(path, contents)
    write_json(data_folder / "archive.json", list_archive(data_folder))
    return path


def list_archive(data_folder: Path) -> list[dict[str, Any]]:
    """One line for each saved edition, newest first."""
    archive = []
    for path in sorted((data_folder / "editions").glob("*.json"), reverse=True):
        saved = json.loads(path.read_text())
        lead = next(story for story in saved["stories"] if story["id"] == saved["lead_id"])
        archive.append(
            {
                "date": saved["date"],
                "story_count": len(saved["stories"]),
                "lead_headline": lead["headline"],
            }
        )
    return archive


def write_json(path: Path, contents: Any) -> None:
    """Writes to a temporary file first, so a crash can't leave a half-written one."""
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(contents, ensure_ascii=False, indent=2) + "\n")
    temporary.replace(path)
