"""Finds the one or two things many people are talking about.

It never reads social media itself. Reporters already sum up what matters there, so a discussion
counts when a story describes many people speaking up, and several sources cover it. One popular
post, or one company's announcement, isn't enough.
"""

import re

from collector.models import Story
from collector.settings import FEWEST_DISCUSSION_SOURCES, MOST_DISCUSSIONS
from collector.text import site_of

PEOPLE = (
    r"(?:giants|companies|ceos|founders|leaders|executives|experts|researchers|scientists|"
    r"developers|engineers|employees|workers|artists|authors|users|critics|fans|investors)"
)
SPEAKING = (
    r"(?:urg(?:e|ed|ing)|warn(?:ed|ing)?|call(?:ed|ing)? (?:for|on)|react(?:ed|ing)?|"
    r"debat(?:e|ed|ing)|push(?:ed|ing)? back|protest(?:ed|ing)?|criticiz(?:e|ed|ing)|"
    r"complain(?:ed|ing)?|speak(?:ing)? (?:out|up)|disagree|rally|divided)"
)
MANY_VOICES = re.compile(
    rf"\b(?:{PEOPLE} (?:are |have )?{SPEAKING}|"
    r"open letter|joint statement|petition|backlash|outcry|uproar|"
    r"(?:went|goes|going|gone) viral|(?:across|all over|flood(?:s|ed|ing)?) social media|"
    r"social media (?:users|reactions?|debate|storm)|"
    r"(?:spark|stir|fuel|reignit)\w* (?:\w+ )?(?:debate|outrage|discussion))\b",
    re.I,
)
# TLDR points to other sources, and a post on X is the thing being discussed.
NOT_REPORTERS = {"tldr.tech", "x.com", "twitter.com"}


def has_many_voices(headline: str, summary: str) -> bool:
    return bool(MANY_VOICES.search(f"{headline}\n{summary}"))


def is_discussion(story: Story) -> bool:
    return story.has_many_voices and count_reporters(story) >= FEWEST_DISCUSSION_SOURCES


def count_reporters(story: Story) -> int:
    """Counts sites rather than names, since one site can appear under two names."""
    sites = {".".join(site_of(link.url).split(".")[-2:]) for link in story.links}
    return len(sites - NOT_REPORTERS)


def mark_discussions(stories: list[Story]) -> None:
    """Moves the most widely covered discussions to their own section."""
    found = sorted(filter(is_discussion, stories), key=lambda story: -count_reporters(story))
    for story in found[:MOST_DISCUSSIONS]:
        story.section = "discussions"
