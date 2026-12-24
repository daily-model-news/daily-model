"""Checks that every link opens, and that it opens the site it says it does."""

from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit

import requests

from collector.models import Link, LinkStatus, Story
from collector.text import site_of
from collector.web import Page, download, is_safe_address

PAGE_IS_GONE = {404, 410}
ENOUGH_TO_CHECK_BYTES = 1_000


def check_links(stories: list[Story]) -> list[Story]:
    """Checks every link, removes broken ones, and drops stories left with none."""
    links = {link.url: link for story in stories for link in story.links}
    with ThreadPoolExecutor(max_workers=10) as workers:
        statuses = dict(zip(links, workers.map(check_link, links), strict=True))

    kept = []
    for story in stories:
        for link in story.links:
            link.status = statuses[link.url]
            if link.status == "broken":
                print(f"  Removed a broken link from “{story.headline}”: {link.url}")
        story.links = [link for link in story.links if link.status != "broken"]
        if story.links:
            kept.append(story)
    return kept


def check_link(url: str) -> LinkStatus:
    if not is_safe_address(url):
        return "broken"
    try:
        return judge_page(url, download(url, ENOUGH_TO_CHECK_BYTES))
    except requests.exceptions.InvalidURL:
        return "broken"
    except requests.RequestException:
        # The site may only be slow or busy, so the reader can still try it.
        return "unchecked"


def judge_page(requested_url: str, page: Page) -> LinkStatus:
    if page.status in PAGE_IS_GONE:
        return "broken"
    if page.status != 200:
        return "unchecked"
    if not is_same_site(requested_url, page.url) or fell_back_to_home(requested_url, page.url):
        return "broken"
    return "working"


def is_same_site(first_url: str, second_url: str) -> bool:
    """Compares the last two parts of each address, so blog.example.com matches example.com."""
    return site_of(first_url).split(".")[-2:] == site_of(second_url).split(".")[-2:]


def fell_back_to_home(requested_url: str, final_url: str) -> bool:
    """Some sites send missing pages to their home page instead of saying they're gone."""
    return urlsplit(requested_url).path.strip("/") != "" and (
        urlsplit(final_url).path.strip("/") == ""
    )


def main_link(story: Story) -> Link:
    """The story's best link: the original source, ahead of TLDR."""
    return next((link for link in story.links if link.name != "TLDR AI"), story.links[0])
