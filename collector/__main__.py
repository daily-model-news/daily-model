"""Builds an edition. Run it with: python -m collector

In the evening it prepares tomorrow's, which the phone opens at its own midnight. The morning's
runs then add what is new.

To build a missed day instead: python -m collector --day 2026-12-23
Only stories that are still in the news feeds can be found for a past day.

The steps, in order:
  1. Read the latest TLDR AI issue and find its big stories.
  2. Read the other news feeds.
  3. Combine stories about the same news.
  4. Check every link.
  5. Pick out what many people are talking about.
  6. Bring in the full articles behind TLDR's links.
  7. Find a picture for each story that has one.
  8. Arrange and save the edition. With too few stories, start again with older news.

No AI is used in any step.
"""

import argparse
import sys
from datetime import UTC, date, datetime, time, timedelta

from collector.articles import add_articles
from collector.big_stories import mark_big_stories
from collector.discussions import mark_discussions
from collector.edition import (
    EditionTooSmallError,
    arrange_edition,
    edition_path,
    is_poorer_than_saved,
    recently_printed_ids,
    save_edition,
    story_id,
)
from collector.feeds import fetch_all_feeds, leave_out_extra
from collector.links import check_links
from collector.log import note
from collector.merge import merge_duplicate_stories
from collector.models import Story, TldrIssue
from collector.pictures import add_pictures
from collector.settings import (
    DATA_FOLDER,
    EDITION_DUE_HOUR,
    NEWS_MAX_AGES,
    NEXT_EDITION_HOUR,
    TIMEZONE,
)
from collector.tldr import fetch_latest_issue


def main() -> int:
    parser = argparse.ArgumentParser(description="Builds an edition of The Daily Model.")
    parser.add_argument("--day", type=date.fromisoformat, help="a past day, such as 2026-12-23")
    past_day: date | None = parser.parse_args().day
    if past_day:
        return build_edition(past_day, datetime.combine(past_day, time(23, 59), TIMEZONE))
    now = datetime.now(UTC)
    return build_edition(day_to_build(now), now)


def day_to_build(now: datetime) -> date:
    """Today, or tomorrow from the evening on."""
    local = now.astimezone(TIMEZONE)
    return local.date() + timedelta(days=local.hour >= NEXT_EDITION_HOUR)


def build_edition(day: date, now: datetime) -> int:
    """Returns 1 when an edition is due but missing, so that GitHub reports a failure."""
    print(f"Building the edition for {day}")
    printed_ids = recently_printed_ids(DATA_FOLDER, day)

    for max_age_hours in NEWS_MAX_AGES:
        stories, unavailable = gather_stories(day, now, max_age_hours, printed_ids)
        try:
            edition = arrange_edition(day, stories, printed_ids, unavailable)
            break
        except EditionTooSmallError as problem:
            print(f"{problem} in the last {max_age_hours} hours")
    else:
        print("Not saved, so the last edition stays up")
        is_due = now.astimezone(TIMEZONE) >= datetime.combine(day, time(EDITION_DUE_HOUR), TIMEZONE)
        return 1 if is_due and not edition_path(DATA_FOLDER, day).exists() else 0

    if is_poorer_than_saved(edition, DATA_FOLDER):
        print("Kept the day's earlier edition, which has more stories from TLDR")
        return 0
    path = save_edition(edition, DATA_FOLDER)
    from_tldr = sum(story.is_from_tldr for story in edition.stories)
    print(f"Saved {len(edition.stories)} stories ({from_tldr} from TLDR) to {path}")
    return 0


def gather_stories(
    day: date, now: datetime, max_age_hours: int, printed_ids: set[str]
) -> tuple[list[Story], list[str]]:
    """Returns finished stories, and the names of sources that were unavailable."""
    unavailable = []
    issue: TldrIssue | None = None
    try:
        issue = fetch_latest_issue(day)
    except Exception as problem:  # The other sources can still fill an edition.
        note("TLDR AI was unavailable", str(problem))
        unavailable.append("TLDR AI")
    if issue:
        mark_big_stories(issue)

    feed_stories, failed_feeds = fetch_all_feeds(now, max_age_hours, printed_ids)
    stories = merge_duplicate_stories((issue.stories if issue else []) + feed_stories)
    # A broken link can leave an extra story with too few sources, so it is asked again.
    stories = leave_out_extra(check_links(leave_out_extra(stories)))
    # Printed ones would take the few places and then be left out.
    mark_discussions([story for story in stories if story_id(story) not in printed_ids])
    add_articles(stories)
    add_pictures(stories)
    return stories, unavailable + failed_feeds


if __name__ == "__main__":
    sys.exit(main())
