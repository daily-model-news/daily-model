"""Finds a meaningful picture for a big story.

Uses the picture a page offers for sharing (its "og:image"). Logos, icons and
automatic cards are skipped, because no picture is better than a meaningless one.
"""

import io
import re
from urllib.parse import urljoin

import imagesize
from bs4 import BeautifulSoup

from collector.links import main_link
from collector.log import note
from collector.models import Picture, Story
from collector.web import DownloadError, download, is_safe_address

MEANINGLESS = re.compile(
    r"logo|icon|avatar|default|placeholder|favicon|opengraph\.githubassets|og[-_]?image\.(?:png|jpg)",
    re.I,
)
SMALLEST_WIDTH = 600
NARROWEST_SHAPE = 1.2
WIDEST_SHAPE = 2.4


def add_pictures(big_stories: list[Story]) -> None:
    for story in big_stories:
        # One awkward page must never stop the edition, whatever went wrong with it.
        try:
            story.picture = find_picture(story)
        except Exception as problem:
            note("Skipped a picture", f"{story.headline} ({problem})")


def find_picture(story: Story) -> Picture | None:
    link = main_link(story)
    page = download(link.url)
    if page.status != 200:
        return None
    picture_url = shared_picture_url(page.content.decode("utf-8", "replace"), page.url)
    if not picture_url or MEANINGLESS.search(picture_url) or not is_safe_address(picture_url):
        return None
    if is_site_banner(picture_url, page.url):
        return None
    image = download(picture_url)
    width, height = imagesize.get(io.BytesIO(image.content))
    if image.status != 200 or not is_good_shape(width, height):
        return None
    return Picture(picture_url, width, height, credit=link.name)


def shared_picture_url(markup: str, page_url: str) -> str | None:
    soup = BeautifulSoup(markup, "html.parser")
    tag = soup.select_one('meta[property="og:image"], meta[name="twitter:image"]')
    return urljoin(page_url, str(tag["content"])) if tag and tag.get("content") else None


def is_site_banner(picture_url: str, page_url: str) -> bool:
    """True when the site's home page shares the same picture, so it says nothing of the story."""
    home_url = urljoin(page_url, "/")
    try:
        home = download(home_url)
    except DownloadError:
        return False
    return picture_url == shared_picture_url(home.content.decode("utf-8", "replace"), home_url)


def is_good_shape(width: int, height: int) -> bool:
    return (
        width >= SMALLEST_WIDTH and height > 0 and NARROWEST_SHAPE <= width / height <= WIDEST_SHAPE
    )
