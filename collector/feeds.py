"""Reads recent stories from the news feeds listed in settings.py."""

import io
import re
from calendar import timegm
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from typing import Any

import feedparser

from collector.discussions import has_many_voices, is_discussion
from collector.edition import story_id
from collector.log import note
from collector.models import Link, Story
from collector.sections import choose_section
from collector.settings import (
    EXTRA_DISCUSSIONS_PER_FEED,
    FEEDS,
    SHORTEST_ARTICLE,
    STORIES_PER_FEED,
    Feed,
)
from collector.text import clean_url, limit_article, paragraphs, plain_text, shorten
from collector.web import download_or_fail

MENTIONS_AI = re.compile(
    r"\b(?:AI|A\.I\.|LLMs?|GPT\S*|Claude|Gemini|OpenAI|Anthropic|machine learning|"
    r"neural|language models?|agents?|agentic)\b",
    re.I,
)
LONGEST_SUMMARY = 600
LONGEST_HEADLINE = 300  # comparing endless ones would hold up the whole edition


def fetch_all_feeds(
    now: datetime, max_age_hours: int, printed_ids: set[str]
) -> tuple[list[Story], list[str]]:
    """Reads every feed at once. Returns the stories and the names of feeds that failed."""
    oldest = now - timedelta(hours=max_age_hours)
    return collect_feeds(FEEDS, oldest, now, printed_ids, download_or_fail)


def collect_feeds(
    feeds: list[Feed],
    oldest: datetime,
    now: datetime,
    printed_ids: set[str],
    fetch: Callable[[str], bytes],
) -> tuple[list[Story], list[str]]:
    def read(feed: Feed) -> list[Story] | None:
        # One broken feed must never stop the edition, whatever went wrong with it.
        try:
            return read_feed(feed, fetch(feed.url), oldest, now, printed_ids)
        except Exception as problem:
            note(f"{feed.name} was unavailable", str(problem))
            return None

    with ThreadPoolExecutor(max_workers=8) as workers:
        results = list(workers.map(read, feeds))
    stories = [story for result in results if result for story in result]
    unavailable = [feed.name for feed, result in zip(feeds, results, strict=True) if result is None]
    return stories, unavailable


def read_feed(
    feed: Feed, content: bytes, oldest: datetime, now: datetime, printed_ids: set[str]
) -> list[Story]:
    """Turns one feed into stories that weren't in earlier editions, newest first."""
    parsed = feedparser.parse(io.BytesIO(content))  # never a file name
    if not parsed.entries:
        raise ValueError("the feed had no stories")

    recent = [
        (published, entry)
        for entry in parsed.entries
        if (published := published_at(entry)) and oldest <= published <= now
    ]
    recent.sort(key=lambda item: item[0], reverse=True)
    stories = [story for _, entry in recent if (story := read_entry(feed, entry))]
    # Printed ones go before counting, or a new day would start with almost nothing.
    stories = [story for story in stories if story_id(story) not in printed_ids]
    for place, story in enumerate(stories):
        story.place_in_feed = place
    # A discussion may be older news here and fresh elsewhere, so a few more are compared.
    extra = [story for story in stories[STORIES_PER_FEED:] if story.has_many_voices]
    return stories[:STORIES_PER_FEED] + extra[:EXTRA_DISCUSSIONS_PER_FEED]


def leave_out_extra(stories: list[Story]) -> list[Story]:
    """Drops the extra stories that turned out not to be a widely covered discussion."""
    return [
        story for story in stories if story.place_in_feed < STORIES_PER_FEED or is_discussion(story)
    ]


def published_at(entry: Any) -> datetime | None:
    moment = entry.get("published_parsed") or entry.get("updated_parsed")
    return datetime.fromtimestamp(timegm(moment), UTC) if moment else None


def read_entry(feed: Feed, entry: Any) -> Story | None:
    headline = shorten(plain_text(entry.get("title", "")), LONGEST_HEADLINE)
    try:
        url = clean_url(entry.get("link", ""))
    except ValueError:  # One malformed link shouldn't cost the whole feed.
        return None
    body = entry["content"][0]["value"] if entry.get("content") else ""
    summary = shorten(plain_text(entry.get("summary", "") or body), LONGEST_SUMMARY)
    if not headline or not url:
        return None
    if feed.covers_other_topics and not MENTIONS_AI.search(f"{headline} {summary}"):
        return None

    article = limit_article(paragraphs(body)) if feed.shares_full_articles else []
    if sum(map(len, article)) < SHORTEST_ARTICLE:
        article = []
    return Story(
        headline=headline,
        summary=summary,
        summary_source=feed.name,
        article=article,
        article_source=feed.name if article else "",
        section=choose_section(headline, summary),
        links=[Link(feed.name, url)],
        has_many_voices=has_many_voices(headline, summary),
    )
