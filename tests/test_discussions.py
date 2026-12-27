"""Finding what many people are talking about, without mistaking one post for a discussion."""

from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import pytest

from collector import __main__ as job
from collector.discussions import has_many_voices, mark_discussions
from collector.edition import arrange_edition, recently_printed_ids, save_edition, story_id
from collector.feeds import collect_feeds, leave_out_extra
from collector.merge import merge_duplicate_stories
from collector.models import Link, Story
from collector.settings import Feed


def story(headline: str, source: str, summary: str = "") -> Story:
    link = Link(source, f"https://{source.lower().replace(' ', '')}.com/{len(headline)}")
    return Story(headline, [link], summary, has_many_voices=has_many_voices(headline, summary))


def discussions(*stories: Story) -> list[Story]:
    merged = merge_duplicate_stories(list(stories))
    mark_discussions(merged)
    return [item for item in merged if item.section == "discussions"]


def test_a_warning_from_many_companies_is_one_story_with_every_source() -> None:
    found = discussions(
        story("‘Do not ignore this’: Tech giants urge post-quantum encryption after warning", "A"),
        story("Quantum threat to encryption: Tech leaders call for post-quantum shift now", "B"),
        story("Acme opens an office in Paris", "C"),
    )
    assert [[link.name for link in item.links] for item in found] == [["A", "B"]]


def test_one_post_or_one_source_is_not_a_discussion() -> None:
    headline = "Developers push back on Acme robot pricing"
    assert not discussions(story(headline, "A"))
    assert not discussions(story(headline, "X"), story(headline + " plan", "A"))
    post = "Acme founder posts on X about new robot"
    assert not discussions(story(post, "A"), story(post + " today", "B"))


def test_different_discussions_are_not_combined() -> None:
    found = merge_duplicate_stories(
        [
            story("OpenAI users criticize tech company over ads in chat replies", "A"),
            story("Google users criticize AI company over broken search results", "B"),
        ]
    )
    # Sharing only words that fit any AI story isn't enough.
    assert len(found) == 2


def test_at_most_two_a_day_and_the_widest_covered_win() -> None:
    stories = []
    for number, topic in enumerate(("music rights", "robot pay", "chip exports"), start=2):
        item = story(f"Artists protest {topic}", "A")
        item.links = [Link(f"Source {n}", f"https://s{n}.com") for n in range(number)]
        stories.append(item)
    mark_discussions(stories)
    assert [item.section == "discussions" for item in stories] == [False, True, True]


def test_an_older_story_counts_only_when_another_source_covers_it_too() -> None:
    now = datetime(2026, 1, 5, 12, tzinfo=UTC)

    def feed(*titles: str) -> bytes:
        items = "".join(
            f"<item><title>{title}</title><link>https://n.com/{hash(title)}</link>"
            f"<pubDate>Mon, 05 Jan 2026 {11 - place:02}:00:00 GMT</pubDate></item>"
            for place, title in enumerate(titles)
        )
        return f'<rss version="2.0"><channel>{items}</channel></rss>'.encode()

    fillers = ("Apples", "Pears", "Plums")
    pages = {
        "a": feed(*fillers, "Artists protest Acme robot singer", "Users complain of rain"),
        "b": feed("Artists protest robot singer from Acme"),
    }
    stories, _ = collect_feeds(
        [Feed("A", "a"), Feed("B", "b")], now - timedelta(hours=36), now, set(), pages.__getitem__
    )
    kept = leave_out_extra(merge_duplicate_stories(stories))
    assert [item.headline for item in kept] == [*fillers, "Artists protest Acme robot singer"]


def test_another_source_does_not_bring_a_printed_discussion_back(tmp_path: Path) -> None:
    day = date(2026, 1, 5)
    covered = story("Artists protest robot singer", "A")
    covered.links += [Link("B", "https://b.com/1"), Link("TLDR AI", "https://tldr.tech/ai/1")]
    covered.section = "discussions"
    ordinary = story("Acme opens an office", "D")
    ordinary.links.append(Link("E", "https://e.com/1"))
    fillers = [story(f"Filler {'x' * number}", "C") for number in range(10)]
    save_edition(arrange_edition(day, [covered, ordinary, *fillers], set(), []), tmp_path)
    printed = recently_printed_ids(tmp_path, day + timedelta(days=1))
    again = Story("Robot singer angers artists", [Link("B", "https://b.com/1")])
    other = Story("Something else", [Link("TLDR AI", "https://tldr.tech/ai/1")])
    assert story_id(again) in printed
    assert story_id(other) not in printed
    # One wrongly combined story must not hide its sources' own news.
    assert story_id(Story("Its own news", [Link("E", "https://e.com/1")])) not in printed


def test_a_summary_from_another_source_cannot_relabel_a_story() -> None:
    assert not discussions(
        story("Acme releases Robot Nine", "A"),
        story("Acme releases Robot Nine", "B", summary="Backlash everywhere."),
    )


def test_one_site_under_two_names_is_one_reporter() -> None:
    item = story("Artists protest robot singer", "Ars Technica")
    item.links = [
        Link("Ars Technica", "https://arstechnica.com/1"),
        Link("arstechnica.com", "https://www.arstechnica.com/2"),
    ]
    mark_discussions([item])
    assert item.section != "discussions"


def test_printed_discussions_leave_their_places_to_new_ones(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    stories = []
    for topic in ("music rights", "robot pay", "chip exports"):
        item = story(f"Artists protest {topic}", "A")
        site = topic.replace(" ", "")
        item.links = [Link("A", f"https://a.com/{site}"), Link("B", f"https://b.com/{site}")]
        stories.append(item)
    monkeypatch.setattr(job, "fetch_latest_issue", lambda day: None)
    monkeypatch.setattr(job, "fetch_all_feeds", lambda *_: (stories, []))
    monkeypatch.setattr(job, "check_links", lambda found: found)
    monkeypatch.setattr(job, "add_articles", lambda found: None)
    monkeypatch.setattr(job, "add_pictures", lambda found: None)
    printed = {story_id(item) for item in stories[:2]}
    now = datetime(2026, 1, 5, 12, tzinfo=UTC)
    found, _ = job.gather_stories(now.date(), now, 36, printed)
    assert [item.section == "discussions" for item in found] == [False, False, True]


def test_an_endless_headline_is_cut() -> None:
    item = f"<item><title>{'word ' * 9000}</title><link>https://n.com/1</link>"
    item += "<pubDate>Mon, 05 Jan 2026 08:00:00 GMT</pubDate></item>"
    page = f'<rss version="2.0"><channel>{item}</channel></rss>'.encode()
    now = datetime(2026, 1, 5, 12, tzinfo=UTC)
    stories, _ = collect_feeds(
        [Feed("A", "a")], now - timedelta(hours=36), now, set(), lambda url: page
    )
    assert len(stories[0].headline) <= 301
