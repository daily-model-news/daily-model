"""The shapes of the data that move through the collector."""

from dataclasses import dataclass, field
from datetime import date
from typing import Literal

Section = Literal["launches", "research", "engineering", "business", "policy", "more"]

# working:   the page opened on the expected site
# unchecked: the site turned our script away, which says nothing about the link itself
# broken:    the page is gone, or the link led somewhere else
LinkStatus = Literal["working", "unchecked", "broken"]


@dataclass
class Link:
    name: str
    url: str
    status: LinkStatus = "unchecked"


@dataclass
class Picture:
    url: str
    width: int
    height: int
    credit: str


@dataclass
class Story:
    headline: str
    links: list[Link]
    summary: str = ""
    teaser: str = ""  # the start of the summary, for lists
    summary_source: str = ""
    article: list[str] = field(default_factory=list)
    article_source: str = ""
    section: Section = "launches"
    is_big: bool = False
    is_from_tldr: bool = False
    place_in_feed: int = 0  # 0 is the newest story from its source
    picture: Picture | None = None
    id: str = ""


@dataclass
class TldrIssue:
    date: date
    url: str
    title: str
    stories: list[Story]


@dataclass
class Edition:
    date: date
    stories: list[Story]
    lead_id: str
    brief_ids: list[str]
    unavailable_sources: list[str]
