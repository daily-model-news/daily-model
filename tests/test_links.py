"""Judging whether a link opens the right page."""

import pytest

from collector.links import check_link, judge_page
from collector.models import LinkStatus
from collector.text import clean_url, site_name
from collector.web import Page, is_safe_address

ARTICLE = "https://www.example.com/news/story"


@pytest.mark.parametrize(
    ("final_url", "status", "expected"),
    [
        (ARTICLE, 200, "working"),
        ("https://blog.example.com/story", 200, "working"),
        (ARTICLE, 404, "broken"),
        ("https://www.example.com/", 200, "broken"),
        ("https://casino.test/win", 200, "broken"),
        (ARTICLE, 403, "unchecked"),
        (ARTICLE, 503, "unchecked"),
    ],
)
def test_judges_where_a_link_ends_up(final_url: str, status: int, expected: LinkStatus) -> None:
    assert judge_page(ARTICLE, Page(final_url, status, b"")) == expected


@pytest.mark.parametrize(
    "url",
    ["http://example.com", "javascript:alert(1)", "https://127.0.0.1/", "https://localhost/", ""],
)
def test_unsafe_addresses_are_never_opened(url: str) -> None:
    assert not is_safe_address(url)
    assert check_link(url) == "broken"


def test_tracking_codes_are_removed_and_real_parameters_kept() -> None:
    url = "https://News.com/a?id=7&utm_source=tldrai&ref=x&reference=9#top"
    assert clean_url(url) == "https://news.com/a?id=7&reference=9"


def test_sites_get_friendly_names() -> None:
    assert site_name("https://developers.openai.com/docs") == "OpenAI"
    assert site_name("https://www.unknown-blog.dev/post") == "unknown-blog.dev"
