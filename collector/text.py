"""Cleans text and web addresses so they can be shown and compared."""

import html
import re
import unicodedata
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from bs4 import BeautifulSoup

from collector.settings import LONGEST_ARTICLE, SITE_NAMES

TRACKING_PREFIXES = ("utm_", "mc_")
TRACKING_NAMES = {"ref", "ref_src", "fbclid", "gclid"}

HEADING_MARK = "## "

COMMON_WORDS = frozenset(
    "a an and are as at be by for from has have how in into is it its new of on or over that "
    "the their this to was what when why will with your you".split()
)


def plain_text(markup: str) -> str:
    """Removes HTML tags and extra spaces."""
    soup = BeautifulSoup(markup, "html.parser")
    # Lines and paragraphs need a space between them. Bold words and links don't.
    for block in soup.find_all(["br", "p", "div", "li", "h1", "h2", "h3", "h4"]):
        block.insert_after(" ")
    text = re.sub(r"\s+", " ", html.unescape(soup.get_text())).strip()
    return text.replace("\u2060", "").replace("(opens in a new window)", "")


def paragraphs(markup: str) -> list[str]:
    """Splits an article into plain paragraphs, leaving out captions and embeds.

    Subheadings start with HEADING_MARK, so the app can style them.
    """
    soup = BeautifulSoup(markup, "html.parser")
    for unwanted in soup(["script", "style", "figure", "iframe", "form", "button"]):
        unwanted.decompose()
    blocks = soup.find_all(["p", "h2", "h3", "h4", "li", "blockquote"])
    # A list item or quote can hold paragraphs of its own. Keep only the innermost block.
    innermost = [block for block in blocks if not block.find(["p", "li"])]
    texts = []
    for block in innermost:
        text = plain_text(str(block))
        if len(text) > 1:
            texts.append(HEADING_MARK + text if block.name in ("h2", "h3", "h4") else text)
    return texts


def shorten(text: str, longest: int) -> str:
    """Cuts long text at the end of a sentence where possible, otherwise at a word."""
    if len(text) <= longest:
        return text
    kept = text[:longest]
    sentence_end = max(kept.rfind(". "), kept.rfind("? "), kept.rfind("! "))
    if sentence_end > longest // 2:
        return kept[: sentence_end + 1]
    return kept.rsplit(" ", 1)[0].rstrip(",;:") + "…"


def limit_article(article: list[str]) -> list[str]:
    """Keeps the start of an extremely long article, and says that there is more."""
    if sum(map(len, article)) <= LONGEST_ARTICLE:
        return article
    kept: list[str] = []
    room = LONGEST_ARTICLE
    for block in article:
        kept.append(shorten(block, room))
        room -= len(block)
        if room <= 0:
            break
    return [*kept, "This article is very long. The rest is at its source."]


def clean_url(url: str) -> str:
    """Removes tracking codes, so the same page always has the same address."""
    parts = urlsplit(url.strip())
    query = [
        (key, value)
        for key, value in parse_qsl(parts.query, keep_blank_values=True)
        if not key.lower().startswith(TRACKING_PREFIXES) and key.lower() not in TRACKING_NAMES
    ]
    return urlunsplit(("https", parts.netloc.lower(), parts.path, urlencode(query), ""))


def site_of(url: str) -> str:
    """The site a link belongs to, without "www."."""
    return (urlsplit(url).hostname or "").removeprefix("www.")


def site_name(url: str) -> str:
    """A friendly name for a link's site, matching subdomains as well."""
    site = site_of(url)
    for known_site, name in SITE_NAMES.items():
        if site == known_site or site.endswith("." + known_site):
            return name
    return site


def key_words(text: str) -> set[str]:
    """The meaningful words in a headline, for comparing one with another."""
    simple = unicodedata.normalize("NFKD", text).lower().replace("’", "'").replace("'s", "")
    words = re.findall(r"[a-z0-9]+(?:\.[0-9]+)*", simple)
    return {word for word in words if word not in COMMON_WORDS and len(word) > 1}
