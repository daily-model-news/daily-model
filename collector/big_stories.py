"""Finds the day's big stories: the ones TLDR names in its issue headline.

A headline such as "OpenAI sound gen 📢, Animating Worlds 🎬, taming reward seeking 🔐"
lists three. Each part is matched to the story that shares the most of its words.
"""

import re

from collector.models import Story, TldrIssue
from collector.text import key_words

# Below this score a match is more likely to be chance than the right story.
LOWEST_SCORE = 0.5


def mark_big_stories(issue: TldrIssue) -> list[Story]:
    """Marks the stories named in the issue's title and returns them in that order."""
    big_stories: list[Story] = []
    for phrase in re.split(r",\s+", issue.title):
        remaining = [story for story in issue.stories if story not in big_stories]
        best = max(remaining, key=lambda story: match_score(phrase, story), default=None)
        if best and match_score(phrase, best) >= LOWEST_SCORE:
            best.is_big = True
            big_stories.append(best)
    return big_stories


def match_score(phrase: str, story: Story) -> float:
    """From 0 to 1: how much of the phrase the story covers. Headline words count double."""
    phrase_words = key_words(phrase)
    if not phrase_words:
        return 0
    headline_words = key_words(story.headline)
    summary_words = key_words(story.summary)
    points = 0.0
    for word in phrase_words:
        if appears_in(word, headline_words):
            points += 1
        elif appears_in(word, summary_words):
            points += 0.5
    return points / len(phrase_words)


def appears_in(word: str, words: set[str]) -> bool:
    """Also matches shortened words, since TLDR writes "gen" for "generation"."""
    return word in words or (len(word) >= 3 and any(other.startswith(word) for other in words))
