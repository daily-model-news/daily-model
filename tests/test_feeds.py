"""Reading news feeds, including broken ones."""

from datetime import UTC, datetime, timedelta
from pathlib import Path

from collector.edition import story_id
from collector.feeds import collect_feeds
from collector.settings import LONGEST_ARTICLE, Feed

NOW = datetime(2026, 1, 5, 12, tzinfo=UTC)
OLDEST = NOW - timedelta(hours=36)
LONG_ARTICLE = "".join(f"<p>Paragraph {n}. {'Words. ' * 60}</p>" for n in range(4))


def feed_with(*items: str) -> bytes:
    return f'<rss version="2.0"><channel>{"".join(items)}</channel></rss>'.encode()


def entry(title: str, day: str = "05", description: str = "About AI.") -> str:
    return (
        f"<item><title>{title}</title><link>https://news.com/{title.replace(' ', '-')}</link>"
        f"<pubDate>Mon, {day} Jan 2026 08:00:00 GMT</pubDate>"
        f"<description><![CDATA[{description}]]></description></item>"
    )


def test_keeps_only_recent_news() -> None:
    content = feed_with(entry("Fresh news"), entry("Old news", day="01"), entry("Future", day="09"))
    stories, _ = collect_feeds(
        [Feed("News", "https://news.com")], OLDEST, NOW, set(), lambda url: content
    )
    assert [story.headline for story in stories] == ["Fresh news"]


def test_printed_stories_make_room_for_older_unread_ones() -> None:
    content = feed_with(*[entry(f"Story {number}") for number in range(5)])
    feeds = [Feed("News", "https://news.com")]
    first_day, _ = collect_feeds(feeds, OLDEST, NOW, set(), lambda url: content)
    printed_ids = {story_id(story) for story in first_day}
    next_day, _ = collect_feeds(feeds, OLDEST, NOW, printed_ids, lambda url: content)
    assert [story.headline for story in next_day] == ["Story 3", "Story 4"]


def test_general_sources_keep_only_ai_stories() -> None:
    content = feed_with(entry("New AI model"), entry("Garden tips", description="Plant bulbs."))
    feed = Feed("News", "https://news.com", covers_other_topics=True)
    stories, _ = collect_feeds([feed], OLDEST, NOW, set(), lambda url: content)
    assert [story.headline for story in stories] == ["New AI model"]


def test_full_articles_come_only_from_sources_that_share_them() -> None:
    content = feed_with(entry("Essay")).replace(
        b"</item>",
        f'<content:encoded xmlns:content="http://purl.org/rss/1.0/modules/content/">'
        f"<![CDATA[{LONG_ARTICLE}]]></content:encoded></item>".encode(),
    )
    sharing = Feed("Essays", "https://essays.com", shares_full_articles=True)
    stories, _ = collect_feeds([sharing], OLDEST, NOW, set(), lambda url: content)
    assert len(stories[0].article) == 4
    stories, _ = collect_feeds(
        [Feed("News", "https://news.com")], OLDEST, NOW, set(), lambda url: content
    )
    assert stories[0].article == []


def test_one_broken_feed_does_not_stop_the_others() -> None:
    def fetch(url: str) -> bytes:
        if "down" in url:
            raise ConnectionError("no answer")
        return b"<html>not a feed" if "odd" in url else feed_with(entry("Fresh news"))

    feeds = [
        Feed("Down", "https://down.com"),
        Feed("Odd", "https://odd.com"),
        Feed("News", "https://news.com"),
    ]
    stories, unavailable = collect_feeds(feeds, OLDEST, NOW, set(), fetch)
    assert len(stories) == 1
    assert unavailable == ["Down", "Odd"]


def test_one_malformed_link_does_not_cost_the_whole_feed() -> None:
    bad = entry("Bad link").replace("https://news.com/Bad-link", "https://[oops")
    content = feed_with(bad, entry("Fresh news"))
    stories, unavailable = collect_feeds(
        [Feed("News", "https://n.com")], OLDEST, NOW, set(), lambda url: content
    )
    assert [story.headline for story in stories] == ["Fresh news"]
    assert unavailable == []


def test_a_feed_cannot_name_a_file_on_this_computer(tmp_path: Path) -> None:
    local = tmp_path / "local.xml"
    local.write_bytes(feed_with(entry("Private file")))
    stories, unavailable = collect_feeds(
        [Feed("News", "https://n.com")], OLDEST, NOW, set(), lambda url: str(local).encode()
    )
    assert stories == []
    assert unavailable == ["News"]


def test_an_endless_article_in_a_feed_is_cut() -> None:
    content = feed_with(entry("Essay")).replace(
        b"</item>",
        f'<content:encoded xmlns:content="http://purl.org/rss/1.0/modules/content/">'
        f"<![CDATA[{LONG_ARTICLE * 300}]]></content:encoded></item>".encode(),
    )
    sharing = Feed("Essays", "https://essays.com", shares_full_articles=True)
    stories, _ = collect_feeds([sharing], OLDEST, NOW, set(), lambda url: content)
    assert sum(map(len, stories[0].article)) < LONGEST_ARTICLE + 200
