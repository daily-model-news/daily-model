"""Downloading from sites that may be hostile."""

import gzip
import io
import time

import pytest
from urllib3 import HTTPResponse

from collector import web
from collector.links import check_link
from collector.models import Link, Story
from collector.pictures import add_pictures
from collector.web import DownloadError, UnsafeAddressError, download, is_public_site

Answers = dict[str, HTTPResponse]


def answer(body: bytes = b"", status: int = 200, **headers: str) -> HTTPResponse:
    named = {name.replace("_", "-"): value for name, value in headers.items()}
    return HTTPResponse(io.BytesIO(body), named, status, preload_content=False)


@pytest.fixture
def internet(monkeypatch: pytest.MonkeyPatch) -> Answers:
    """A pretend internet. Any address missing from it fails the test's download."""
    answers: Answers = {}
    monkeypatch.setattr(web, "is_public_site", lambda host: "private" not in host)
    monkeypatch.setattr(web.connections, "request", lambda method, url, **options: answers[url])
    return answers


def test_follows_redirects_and_reports_where_they_end(internet: Answers) -> None:
    internet["https://a.com/1"] = answer(status=302, Location="http://b.com/2")
    internet["https://b.com/2"] = answer(b"hello")
    page = download("https://a.com/1")
    assert (page.url, page.content) == ("https://b.com/2", b"hello")


@pytest.mark.parametrize(
    "destination",
    ["http://127.0.0.1/", "https://10.0.0.1/", "https://private.com/", "file:///etc/hosts"],
)
def test_never_follows_a_redirect_somewhere_private(internet: Answers, destination: str) -> None:
    internet["https://a.com/1"] = answer(status=302, Location=destination)
    with pytest.raises(UnsafeAddressError):
        download("https://a.com/1")


def test_other_ways_of_writing_a_private_address_are_caught() -> None:
    for host in ("127.1", "0x7f.0.0.1", "10.1", "localhost"):
        assert not is_public_site(host)


def test_gives_up_on_endless_redirects(internet: Answers) -> None:
    internet["https://a.com/"] = answer(status=302, Location="https://a.com/")
    with pytest.raises(DownloadError, match="too many"):
        download("https://a.com/")


def test_compressed_pages_cannot_swell_past_the_limit(internet: Answers) -> None:
    bomb = gzip.compress(b"0" * 50_000_000)
    internet["https://a.com/"] = answer(bomb, Content_Encoding="gzip")
    assert len(download("https://a.com/", 10_000).content) == 10_000


def test_slow_sites_cannot_hold_up_the_job(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(web, "DOWNLOAD_SECONDS", 0.1)
    monkeypatch.setattr(web, "follow_redirects", lambda url, limit: time.sleep(5))
    started = time.monotonic()
    with pytest.raises(DownloadError, match="too long"):
        download("https://a.com/")
    assert time.monotonic() - started < 2


@pytest.mark.parametrize("bad", ["https://[oops", "https://a..b.com/x", f"https://{'a' * 70}.com/"])
def test_malformed_addresses_never_stop_an_edition(internet: Answers, bad: str) -> None:
    assert check_link(bad) in ("broken", "unchecked")
    internet["https://a.com/1"] = answer(status=302, Location=bad)
    assert check_link("https://a.com/1") in ("broken", "unchecked")
    page = f'<meta property="og:image" content="{bad}">'.encode()
    internet["https://a.com/2"] = answer(page)
    story = Story("Big", [Link("A", "https://a.com/2")], is_big=True)
    add_pictures([story])
    assert story.picture is None
