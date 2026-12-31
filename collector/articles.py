"""Finds the full article behind each TLDR link, so it can be read inside the app.

It reads only what a site shows to everyone. Sites that ask scripts to stay away, block
them, or need a subscription are left alone, and the story keeps its summary and link.
"""

from concurrent.futures import ThreadPoolExecutor
from functools import cache
from urllib.parse import urljoin
from urllib.robotparser import RobotFileParser

import trafilatura

from collector.links import main_link
from collector.log import note
from collector.models import Story
from collector.settings import (
    LARGEST_ARTICLE_PAGE_BYTES,
    SHORTEST_ARTICLE,
    SITES_WITHOUT_ARTICLES,
    USER_AGENT_NAME,
)
from collector.text import HEADING_MARK, key_words, limit_article, paragraphs, site_of
from collector.web import DownloadError, download

LONGEST_LABEL = 60


def add_articles(stories: list[Story]) -> None:
    """Gives TLDR stories the article TLDR links to.

    If that can't be read, an article from another source's feed stays in place.
    """
    from_tldr = [story for story in stories if story.is_from_tldr]
    with ThreadPoolExecutor(max_workers=16) as workers:
        list(workers.map(add_article, from_tldr))


def add_article(story: Story) -> None:
    # One awkward page must never stop the edition, whatever went wrong with it.
    try:
        article = fetch_article(main_link(story).url, story.headline)
    except Exception as problem:
        note("Kept only the summary of a story", f"{story.headline} ({problem})")
        return
    story.article = article
    story.article_source = main_link(story).name


def fetch_article(url: str, headline: str) -> list[str]:
    """Raises ValueError, with the reason, when there is no article to show."""
    if site_of(url) in SITES_WITHOUT_ARTICLES:
        raise ValueError("its pages only describe the paper")
    if not allows_scripts(url):
        raise ValueError("the site asks scripts not to read it")
    page = download(url, LARGEST_ARTICLE_PAGE_BYTES)
    if page.status != 200:
        raise ValueError(f"the site answered {page.status}")
    if page.content.startswith(b"%PDF"):
        raise ValueError("it is a PDF")
    return read_article(page.content.decode("utf-8", "replace"), headline)


def read_article(markup: str, headline: str) -> list[str]:
    """Picks the article out of a web page, leaving out menus, adverts and comments."""
    if needs_subscription(markup):
        raise ValueError("it needs a subscription")
    body = trafilatura.extract(
        markup, output_format="html", include_comments=False, include_tables=False
    )
    article = trim_ends(paragraphs(body or ""), headline)
    if sum(map(len, article)) < SHORTEST_ARTICLE:
        raise ValueError("no article text was found")
    return limit_article(article)


def needs_subscription(markup: str) -> bool:
    """Publishers mark subscriber-only pages this way for search engines."""
    compact = "".join(markup.split()).lower()
    return '"isaccessibleforfree":false' in compact or '"isaccessibleforfree":"false"' in compact


def trim_ends(article: list[str], headline: str) -> list[str]:
    """Removes labels and dates before the first sentence, and headings after the last."""
    start, end = 0, len(article)
    while start < end and (is_label(article[start]) or is_headline(article[start], headline)):
        start += 1
    while end > start and article[end - 1].startswith(HEADING_MARK):
        end -= 1
    return article[start:end]


def is_label(text: str) -> bool:
    """Short text that isn't a sentence or a subheading, such as "4 minute read"."""
    is_sentence = text.endswith((".", "?", "!", ":", "”", '"'))
    return len(text) < LONGEST_LABEL and not is_sentence and not text.startswith(HEADING_MARK)


def is_headline(text: str, headline: str) -> bool:
    """The app already shows the headline, so the article shouldn't open by repeating it."""
    return text.startswith(HEADING_MARK) and len(key_words(text) & key_words(headline)) >= 2


def allows_scripts(url: str) -> bool:
    return read_site_rules(urljoin(url, "/robots.txt")).can_fetch(USER_AGENT_NAME, url)


@cache
def read_site_rules(rules_url: str) -> RobotFileParser:
    """Reads a site's robots.txt, where it says what scripts may open."""
    rules = RobotFileParser()
    try:
        page = download(rules_url)
        lines = page.content.decode("utf-8", "replace").splitlines() if page.status == 200 else []
    except DownloadError:
        lines = []  # No rules to be found, so the usual ones apply.
    rules.parse(lines)
    return rules
