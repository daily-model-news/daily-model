"""Combines stories about the same news, so each appears once with all its sources."""

from collector.models import Story
from collector.text import key_words

WORDS_IN_ANY_STORY = set(
    "ai openai google anthropic microsoft meta tech company companies model models ceo ceos "
    "giants founders leaders experts researchers developers employees users critics artists new "
    "open letter joint statement backlash says say call calls urge urges warn warns warning "
    "protest criticize react reacts debate".split()
)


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
    if len(shared) >= 3 and len(shared) / smaller >= 0.6:
        return True
    # Reporters word the same discussion very differently, so less overlap is enough. Words that
    # fit almost any AI story don't count.
    first_words, second_words = first_words - WORDS_IN_ANY_STORY, second_words - WORDS_IN_ANY_STORY
    shared = first_words & second_words
    both_discuss = first.has_many_voices and second.has_many_voices
    return (
        both_discuss
        and len(shared) >= 3
        and len(shared) / min(len(first_words), len(second_words)) >= 0.4
    )


def source_urls(story: Story) -> set[str]:
    """The story's own pages. TLDR's issue page is left out because all its stories share it."""
    return {link.url.rstrip("/") for link in story.links if link.name != "TLDR AI"}


def absorb(kept: Story, duplicate: Story) -> None:
    kept.place_in_feed = min(kept.place_in_feed, duplicate.place_in_feed)
    known_urls = {link.url.rstrip("/") for link in kept.links}
    known_names = {link.name for link in kept.links}
    for link in duplicate.links:
        if link.url.rstrip("/") not in known_urls and link.name not in known_names:
            kept.links.append(link)
    if not kept.article:
        kept.article, kept.article_source = duplicate.article, duplicate.article_source
    if not kept.summary:
        kept.summary, kept.summary_source = duplicate.summary, duplicate.summary_source
