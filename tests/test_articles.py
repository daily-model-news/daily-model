"""Picking a readable article out of a web page."""

import pytest

from collector import articles
from collector.articles import fetch_article, read_article
from collector.models import Link, Story
from collector.settings import LONGEST_ARTICLE
from collector.text import limit_article, plain_text
from collector.web import Page

SENTENCE = "This sentence is part of a long and careful report about how robots learn to walk. "
BODY = "".join(f"<p>Part {number}. {SENTENCE * 4}</p>" for number in range(6))
PAGE = f"""<html><body><nav><a href="/">Home</a><a href="/buy">Subscribe today</a></nav>
<article><h1>Robots Learn to Walk</h1><p>4 minute read</p>{BODY}<h2>Citation</h2></article>
<footer>Copyright Acme</footer></body></html>"""


def test_keeps_the_article_and_drops_everything_around_it() -> None:
    article = read_article(PAGE, "Robots Learn to Walk")
    assert article[0].startswith("Part 0.")
    assert article[-1].startswith("Part 5.")
    assert len(article) == 6


def test_subscriber_only_and_empty_pages_are_refused() -> None:
    marker = '<script type="application/ld+json">{"isAccessibleForFree": false}</script>'
    with pytest.raises(ValueError, match="subscription"):
        read_article(PAGE.replace("<body>", f"<body>{marker}"), "")
    with pytest.raises(ValueError, match="no article"):
        read_article("<p>Please turn on JavaScript.</p>", "")


def test_sites_that_ask_scripts_to_stay_away_are_not_read(monkeypatch: pytest.MonkeyPatch) -> None:
    opened: list[str] = []

    def download(url: str) -> Page:
        opened.append(url)
        return Page(url, 200, b"User-agent: *\nDisallow: /private/")

    monkeypatch.setattr(articles, "download", download)
    articles.read_site_rules.cache_clear()
    with pytest.raises(ValueError, match="asks scripts"):
        fetch_article("https://news.com/private/story", "")
    assert opened == ["https://news.com/robots.txt"]
    articles.read_site_rules.cache_clear()


def test_links_and_bold_words_do_not_break_up_text() -> None:
    assert (
        plain_text("<p>Add <b>:tee</b>, or <a>r</a>un.</p><p>Next.</p>")
        == "Add :tee, or run. Next."
    )


def test_tldrs_own_link_comes_before_another_sources_article(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def fetch(url: str, headline: str) -> list[str]:
        if "blocked" in url:
            raise ValueError("the site answered 403")
        return ["From the link"]

    monkeypatch.setattr(articles, "fetch_article", fetch)
    stories = [
        Story(name, [Link("Site", f"https://{name}.com/a")], article=["From a feed"])
        for name in ("open", "blocked", "other")
    ]
    stories[0].is_from_tldr = stories[1].is_from_tldr = True
    articles.add_articles(stories)
    assert [story.article for story in stories] == [
        ["From the link"],
        ["From a feed"],
        ["From a feed"],
    ]


def test_an_endless_article_is_cut_and_says_so() -> None:
    page = "".join(f"<p>Paragraph {n}. {'Words. ' * 60}</p>" for n in range(1_000))
    article = read_article(f"<html><body><article>{page}</article></body></html>", "Headline")
    assert sum(map(len, article)) < LONGEST_ARTICLE + 200
    assert article[0].startswith("Paragraph 0.")
    assert "rest is at its source" in article[-1]
    assert sum(map(len, limit_article(["x" * 1_000_000]))) < LONGEST_ARTICLE + 200
