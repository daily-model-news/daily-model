"""Finds a meaningful picture for each story that has one.

Uses the picture a page offers for sharing (its "og:image"), or else one from inside the
article. Logos, icons and automatic cards are skipped, because no picture is better than
a meaningless one.
"""

import io
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from functools import cache
from urllib.parse import urljoin

import imagesize
from bs4 import BeautifulSoup

from collector.articles import allows_scripts
from collector.links import main_link
from collector.log import note
from collector.models import Picture, Story
from collector.settings import LARGEST_ARTICLE_PAGE_BYTES, LARGEST_PICTURE_BYTES
from collector.web import DownloadError, download, is_safe_address

MEANINGLESS = re.compile(
    r"logo|icon|avatar|default|placeholder|badge|opengraph\.githubassets|og[-_]?image\.(?:png|jpg)",
    re.I,
)
MOST_TRIED = 5
SMALLEST_WIDTH = 600
NARROWEST_SHAPE = 1.2
WIDEST_SHAPE = 2.4


def add_pictures(stories: list[Story]) -> None:
    with ThreadPoolExecutor(max_workers=16) as workers:
        list(workers.map(add_picture, stories))
    remove_repeated_pictures(stories)


def add_picture(story: Story) -> None:
    # One awkward page must never stop the edition, whatever went wrong with it.
    try:
        story.picture = find_picture(story)
    except Exception as problem:
        note("Skipped a picture", f"{story.headline} ({problem})")


def remove_repeated_pictures(stories: list[Story]) -> None:
    """A picture shared by several stories belongs to the site, not to any one of them."""
    uses = Counter(story.picture.url for story in stories if story.picture)
    for story in stories:
        if story.picture and uses[story.picture.url] > 1:
            story.picture = None


def find_picture(story: Story) -> Picture | None:
    link = main_link(story)
    if not allows_scripts(link.url):
        return None
    page = download(link.url, LARGEST_ARTICLE_PAGE_BYTES)
    if page.status != 200:
        return None
    for url in picture_urls(page.content.decode("utf-8", "replace"), page.url):
        if not is_site_banner(url, page.url) and (size := picture_size(url)):
            return Picture(url, *size, credit=link.name)
    return None


def picture_urls(markup: str, page_url: str) -> list[str]:
    """The picture the page shares, then the first few inside its article."""
    article = BeautifulSoup(markup, "html.parser").select("article img, main img")
    inside = [str(tag.get("data-src") or tag.get("src") or "") for tag in article]
    found = [
        shared_picture_url(markup, page_url) or "",
        *(urljoin(page_url, url) for url in inside),
    ]
    meaningful = [url for url in found if is_safe_address(url) and not MEANINGLESS.search(url)]
    return meaningful[:MOST_TRIED]


def picture_size(url: str) -> tuple[int, int] | None:
    """None when the picture is missing, too small, an awkward shape or too heavy for a phone."""
    try:
        image = download(url, LARGEST_PICTURE_BYTES)
    except DownloadError:
        return None
    width, height = imagesize.get(io.BytesIO(image.content))
    is_too_heavy = len(image.content) >= LARGEST_PICTURE_BYTES
    if image.status != 200 or is_too_heavy or not is_good_shape(width, height):
        return None
    return width, height


def shared_picture_url(markup: str, page_url: str) -> str | None:
    soup = BeautifulSoup(markup, "html.parser")
    tag = soup.select_one('meta[property="og:image"], meta[name="twitter:image"]')
    return urljoin(page_url, str(tag["content"])) if tag and tag.get("content") else None


def is_site_banner(picture_url: str, page_url: str) -> bool:
    """True when the site's home page shares the same picture, so it says nothing of the story."""
    return picture_url == home_picture_url(urljoin(page_url, "/"))


@cache
def home_picture_url(home_url: str) -> str | None:
    try:
        home = download(home_url, LARGEST_ARTICLE_PAGE_BYTES)
    except DownloadError:
        return None
    return shared_picture_url(home.content.decode("utf-8", "replace"), home_url)


def is_good_shape(width: int, height: int) -> bool:
    return (
        width >= SMALLEST_WIDTH and height > 0 and NARROWEST_SHAPE <= width / height <= WIDEST_SHAPE
    )
