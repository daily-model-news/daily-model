"""Finding what many people are talking about, without mistaking one post for a discussion."""

from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from collector.discussions import has_many_voices, is_discussion
from collector.edition import arrange_edition, recently_printed_ids, save_edition, story_id
from collector.feeds import collect_feeds, leave_out_extra
from collector.merge import merge_duplicate_stories
from collector.models import Link, Story
from collector.sections import choose_section
from collector.settings import Feed


def story(headline: str, source: str, summary: str = "") -> Story:
    link = Link(source, f"https://{source.lower().replace(' ', '')}.com/{len(headline)}")
    return Story(headline, [link], summary, has_many_voices=has_many_voices(headline, summary))


def discussions(*stories: Story) -> list[Story]:
    merged = merge_duplicate_stories(list(stories))
    return [item for item in merged if is_discussion(item)]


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


def test_a_summary_from_another_source_cannot_make_a_story_a_discussion() -> None:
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
    assert not is_discussion(item)


def test_an_endless_headline_is_cut() -> None:
    item = f"<item><title>{'word ' * 9000}</title><link>https://n.com/1</link>"
    item += "<pubDate>Mon, 05 Jan 2026 08:00:00 GMT</pubDate></item>"
    page = f'<rss version="2.0"><channel>{item}</channel></rss>'.encode()
    now = datetime(2026, 1, 5, 12, tzinfo=UTC)
    stories, _ = collect_feeds(
        [Feed("A", "a")], now - timedelta(hours=36), now, set(), lambda url: page
    )
    assert len(stories[0].headline) <= 301


def test_a_discussion_goes_in_its_usual_section_ahead_of_single_reports() -> None:
    item = story("Tech giants urge post-quantum encryption", "A")
    item.links.append(Link("B", "https://b.com/1"))
    item.section = choose_section(item.headline, "")
    item.place_in_feed = 6  # read only for comparing
    fillers = [story(f"Filler {'x' * number}", "C") for number in range(20)]
    edition = arrange_edition(date(2026, 1, 5), [*fillers, item], set(), [])
    assert edition.stories[0] is item
    assert item.section == "policy"
