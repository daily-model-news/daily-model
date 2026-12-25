"""Builds today's edition. Run it with: python -m collector

To build a missed day instead: python -m collector --day 2026-12-23
Only stories that are still in the news feeds can be found for a past day.

The steps, in order:
  1. Read the latest TLDR AI issue and find its big stories.
  2. Read the other news feeds.
  3. Combine stories about the same news.
  4. Check every link.
  5. Bring in the full articles behind TLDR's links.
  6. Find a picture for each story that has one.
  7. Arrange and save the edition.

No AI is used in any step.
"""

import argparse
import sys
from datetime import UTC, date, datetime, time

from collector.articles import add_articles
from collector.big_stories import mark_big_stories
from collector.edition import (
    EditionTooSmallError,
    arrange_edition,
    edition_path,
    is_poorer_than_saved,
    recently_printed_ids,
    save_edition,
)
from collector.feeds import fetch_all_feeds
from collector.links import check_links
from collector.log import note
from collector.merge import merge_duplicate_stories
from collector.models import TldrIssue
from collector.pictures import add_pictures
from collector.settings import DATA_FOLDER, EDITION_DUE_HOUR, TIMEZONE
from collector.tldr import fetch_latest_issue


def main() -> int:
    parser = argparse.ArgumentParser(description="Builds an edition of The Daily Model.")
    parser.add_argument("--day", type=date.fromisoformat, help="a past day, such as 2026-12-23")
    past_day: date | None = parser.parse_args().day
    if past_day:
        return build_edition(datetime.combine(past_day, time(23, 59), TIMEZONE))
    return build_edition(datetime.now(UTC))


def build_edition(now: datetime) -> int:
    """Returns 1 when an edition is due but missing, so that GitHub reports a failure."""
    today = now.astimezone(TIMEZONE).date()
    print(f"Building the edition for {today}")

    unavailable = []
    issue: TldrIssue | None = None
    try:
        issue = fetch_latest_issue(today)
    except Exception as problem:  # The other sources can still fill an edition.
        note("TLDR AI was unavailable", str(problem))
        unavailable.append("TLDR AI")
    if issue:
        mark_big_stories(issue)

    printed_ids = recently_printed_ids(DATA_FOLDER, today)
    feed_stories, failed_feeds = fetch_all_feeds(now, printed_ids)
    stories = merge_duplicate_stories((issue.stories if issue else []) + feed_stories)
    stories = check_links(stories)
    add_articles(stories)
    add_pictures(stories)

    try:
        edition = arrange_edition(today, stories, printed_ids, unavailable + failed_feeds)
    except EditionTooSmallError as problem:
        print(f"Not saved, so the last edition stays up: {problem}")
        is_early = now.astimezone(TIMEZONE).hour < EDITION_DUE_HOUR
        return 0 if is_early or edition_path(DATA_FOLDER, today).exists() else 1

    if is_poorer_than_saved(edition, DATA_FOLDER):
        print("Kept today's earlier edition, which has more stories from TLDR")
        return 0
    path = save_edition(edition, DATA_FOLDER)
    from_tldr = sum(story.is_from_tldr for story in edition.stories)
    print(f"Saved {len(edition.stories)} stories ({from_tldr} from TLDR) to {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
