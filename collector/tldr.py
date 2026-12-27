"""Reads the latest TLDR AI issue from TLDR's public website."""

import io
import re
from datetime import date, timedelta

import feedparser
from bs4 import BeautifulSoup, Tag

from collector.discussions import has_many_voices
from collector.models import Link, Section, Story, TldrIssue
from collector.sections import choose_section
from collector.settings import TLDR_FEED, TLDR_MAX_AGE_DAYS
from collector.text import clean_url, plain_text, site_name
from collector.web import download_or_fail

# Where a TLDR heading points when the story's own words don't settle its section.
SECTION_FOR_HEADING: dict[str, Section] = {
    "Headlines & Launches": "launches",
    "Deep Dives & Analysis": "research",
    "Engineering & Research": "engineering",
}

# TLDR ends headlines with notes such as "(4 minute read)", which the app doesn't need.
HEADLINE_NOTE = re.compile(
    r"\s*\((?:\d+ (?:minute|hour) read|GitHub Repo|Sponsor|[^()]*Website)\)\s*$", re.I
)


def fetch_latest_issue(today: date) -> TldrIssue | None:
    """Returns the newest issue, or None when it is too old to be news."""
    feed = feedparser.parse(io.BytesIO(download_or_fail(TLDR_FEED)))
    dated_links = [
        (date.fromisoformat(match.group(1)), entry.link)
        for entry in feed.entries
        if (match := re.search(r"/ai/(\d{4}-\d{2}-\d{2})$", entry.link))
    ]
    recent = [item for item in dated_links if item[0] <= today]
    if not recent:
        return None
    issue_date, url = max(recent)
    if today - issue_date > timedelta(days=TLDR_MAX_AGE_DAYS):
        return None
    return read_issue(download_or_fail(url).decode("utf-8", "replace"), issue_date, url)


def read_issue(markup: str, issue_date: date, url: str) -> TldrIssue:
    """Turns an issue's web page into stories, leaving out sponsored items."""
    soup = BeautifulSoup(markup, "html.parser")
    # The page's first heading is the date. Its second is the issue's title.
    headings = [plain_text(str(heading)) for heading in soup.find_all(["h1", "h2"])]
    title = next((text for text in headings if not text.startswith("TLDR")), "")

    stories = []
    for section in soup.find_all("section"):
        header = section.find("header")
        heading_tag = header.find("h3") if isinstance(header, Tag) else None
        heading = plain_text(str(heading_tag)) if heading_tag else ""
        for article in section.find_all("article"):
            story = read_story(article, heading, url)
            if story:
                stories.append(story)
    return TldrIssue(issue_date, url, title, stories)


def read_story(article: Tag, heading: str, issue_url: str) -> Story | None:
    """Reads one item. Returns None for sponsored or incomplete items."""
    anchor = article.find("a", href=True)
    headline_tag = article.find("h3")
    body = article.find(class_="newsletter-html")
    if not (isinstance(anchor, Tag) and headline_tag and body):
        return None

    raw_headline = plain_text(str(headline_tag))
    if "(sponsor)" in raw_headline.lower():
        return None

    try:
        source_url = clean_url(str(anchor["href"]))
    except ValueError:
        return None
    headline = HEADLINE_NOTE.sub("", raw_headline)
    summary = plain_text(str(body))
    return Story(
        headline=headline,
        summary=summary,
        summary_source="TLDR AI",
        section=choose_section(headline, summary, SECTION_FOR_HEADING.get(heading)),
        links=[Link(site_name(source_url), source_url), Link("TLDR AI", issue_url)],
        is_from_tldr=True,
        has_many_voices=has_many_voices(headline, summary),
    )
