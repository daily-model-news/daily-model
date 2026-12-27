"""The shapes of the data that move through the collector."""

from dataclasses import dataclass, field
from datetime import date
from typing import Literal

Section = Literal[
    "discussions", "launches", "research", "engineering", "business", "policy", "more"
]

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
    has_many_voices: bool = False  # it describes many people speaking up about something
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
    unavailable_sources: list[str]


# The Models tab. These match the shapes in web/types.d.ts.


@dataclass
class RankedModel:
    name: str
    company: str  # the id of a Company in settings.py
    is_open: bool  # anyone may download it
    score: int  # out of 100
    tests: int


@dataclass
class RankedGroup:
    id: str
    name: str
    covers: str
    test_count: int
    ranked: list[RankedModel]  # each company's best, highest first
    too_new: list[str]  # leading models that haven't taken enough of these tests


@dataclass
class PricedModel:
    name: str
    company: str
    is_open: bool
    overall: float
    read_price: float  # dollars per million tokens
    written_price: float
    is_makers_price: bool


@dataclass
class RecordScore:
    """A model that had the best overall score when it came out."""

    date: str
    name: str
    company: str
    overall: float


@dataclass
class NewModel:
    date: str
    name: str
    company: str
    is_open: bool
    read_price: float | None
    written_price: float | None


@dataclass
class ModelReport:
    updated: str  # the day anything last changed
    groups: list[RankedGroup]
    priced: list[PricedModel]
    best_records: list[RecordScore]
    open_records: list[RecordScore]
    newest: list[NewModel]
