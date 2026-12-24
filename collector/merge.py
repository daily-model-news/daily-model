"""Combines stories about the same news, so each appears once with all its sources."""

from collector.models import Story
from collector.text import key_words


def merge_duplicate_stories(stories: list[Story]) -> list[Story]:
    """Keeps the first version of each story, so list the preferred source first."""
    merged: list[Story] = []
    for story in stories:
        match = next((kept for kept in merged if is_same_news(kept, story)), None)
        if match:
            absorb(match, story)
        else:
            merged.append(story)
    return merged


def is_same_news(first: Story, second: Story) -> bool:
    """True for a shared link, or for headlines that share most of their key words."""
    if source_urls(first) & source_urls(second):
        return True
    first_words, second_words = key_words(first.headline), key_words(second.headline)
    shared = first_words & second_words
    smaller = min(len(first_words), len(second_words))
    # Three shared words guards against short headlines matching by chance.
    return len(shared) >= 3 and len(shared) / smaller >= 0.6


def source_urls(story: Story) -> set[str]:
    """The story's own pages. TLDR's issue page is left out because all its stories share it."""
    return {link.url.rstrip("/") for link in story.links if link.name != "TLDR AI"}


def absorb(kept: Story, duplicate: Story) -> None:
    known_urls = {link.url.rstrip("/") for link in kept.links}
    known_names = {link.name for link in kept.links}
    for link in duplicate.links:
        if link.url.rstrip("/") not in known_urls and link.name not in known_names:
            kept.links.append(link)
    if not kept.article:
        kept.article, kept.article_source = duplicate.article, duplicate.article_source
    if not kept.summary:
        kept.summary, kept.summary_source = duplicate.summary, duplicate.summary_source
