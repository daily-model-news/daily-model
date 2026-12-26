"""Combining, ranking, saving and archiving stories."""

from datetime import date
from pathlib import Path

import pytest

from collector.edition import (
    EditionTooSmallError,
    arrange_edition,
    is_poorer_than_saved,
    list_archive,
    recently_printed_ids,
    save_edition,
)
from collector.merge import merge_duplicate_stories
from collector.models import Link, Picture, Story
from collector.pictures import (
    is_good_shape,
    picture_urls,
    remove_repeated_pictures,
    shared_picture_url,
)
from collector.sections import choose_section

MONDAY, TUESDAY = date(2026, 1, 5), date(2026, 1, 6)


def story(name: str, is_from_tldr: bool = False, is_big: bool = False) -> Story:
    link = Link("News", f"https://news.com/{name}")
    return Story(name, [link], summary="Short.", is_from_tldr=is_from_tldr, is_big=is_big)


def many(count: int, prefix: str = "story") -> list[Story]:
    return [story(f"{prefix}-{number}") for number in range(count)]


def test_same_news_is_combined_and_keeps_every_source() -> None:
    first = Story("Acme buys Globex for robots", [Link("A", "https://a.com/1")], summary="One.")
    second = Story(
        "Acme buys robots maker Globex", [Link("B", "https://b.com/2")], article=["Full"]
    )
    different = Story("Acme opens Paris office", [Link("C", "https://c.com/3")])
    merged = merge_duplicate_stories([first, second, different])
    assert len(merged) == 2
    assert [link.name for link in merged[0].links] == ["A", "B"]
    assert merged[0].article == ["Full"]


def test_tldr_stories_are_not_combined_for_sharing_an_issue_page() -> None:
    issue_page = "https://tldr.tech/ai/2026-01-05"
    stories = [
        Story(name, [Link("X", f"https://x.com/{name}"), Link("TLDR AI", issue_page)])
        for name in ("Apples", "Oranges")
    ]
    assert len(merge_duplicate_stories(stories)) == 2


def test_big_stories_come_first_and_one_with_a_picture_leads() -> None:
    plain_big, pictured_big = story("big-1", True, True), story("big-2", True, True)
    pictured_big.picture = Picture("https://news.com/p.jpg", 1200, 630, "News")
    stories = [*many(8), story("tldr", True), plain_big, pictured_big]
    edition = arrange_edition(MONDAY, stories, set(), [])
    assert [item.headline for item in edition.stories[:3]] == ["big-1", "big-2", "tldr"]
    assert edition.lead_id == pictured_big.id


def test_a_nearly_empty_edition_is_refused() -> None:
    with pytest.raises(EditionTooSmallError):
        arrange_edition(MONDAY, many(9), set(), [])


def test_running_twice_gives_the_same_edition(tmp_path: Path) -> None:
    for _ in range(2):
        printed = recently_printed_ids(tmp_path, MONDAY)
        save_edition(arrange_edition(MONDAY, many(12), printed, []), tmp_path)
    assert [line["story_count"] for line in list_archive(tmp_path)] == [12]


def test_the_archive_keeps_old_editions_and_news_is_not_repeated(tmp_path: Path) -> None:
    save_edition(arrange_edition(MONDAY, many(12), set(), []), tmp_path)
    printed = recently_printed_ids(tmp_path, TUESDAY)
    tuesday = arrange_edition(TUESDAY, many(12) + many(10, "new"), printed, [])
    save_edition(tuesday, tmp_path)
    assert all(item.headline.startswith("new") for item in tuesday.stories)
    assert [line["date"] for line in list_archive(tmp_path)] == ["2026-01-06", "2026-01-05"]


def test_picture_address_and_shape() -> None:
    markup = '<meta property="og:image" content="/share.jpg">'
    assert shared_picture_url(markup, "https://a.com/post") == "https://a.com/share.jpg"
    assert is_good_shape(1200, 630)
    assert not is_good_shape(400, 210)
    assert not is_good_shape(800, 800)


def test_new_abilities_count_as_launches() -> None:
    for headline in (
        "Popular to-do app Things now works with ChatGPT and Claude",
        "Gemini Helium for cyber is Google's latest AI model for cyber defense",
        "Claude projects can now message each other",
        "Vercel AI Gateway adds batch processing in beta",
    ):
        assert choose_section(headline, "") == "launches", headline
    assert choose_section("Why tech made us feel insane this year", "") == "more"
    assert choose_section("Court adds a hearing on AI", "") == "policy"


def test_sections_follow_the_headline_first() -> None:
    assert choose_section("Senate debates AI", "", "launches") == "policy"
    assert choose_section("Acme raises $2 billion", "") == "business"
    assert choose_section("A quiet Tuesday", "", "engineering") == "engineering"
    assert choose_section("A quiet Tuesday", "") == "more"


def test_every_source_is_heard_before_any_source_repeats() -> None:
    second_helping = many(20, "busy-source")
    for item in second_helping:
        item.place_in_feed = 1
    edition = arrange_edition(MONDAY, [*second_helping, *many(5, "quiet-source")], set(), [])
    assert all(item.headline.startswith("quiet") for item in edition.stories[:5])


def test_a_rerun_without_tldr_does_not_replace_a_fuller_edition(tmp_path: Path) -> None:
    full = arrange_edition(MONDAY, [*many(9), story("tldr", True)], set(), [])
    without_tldr = arrange_edition(MONDAY, many(12), set(), ["TLDR AI"])
    assert not is_poorer_than_saved(full, tmp_path)
    save_edition(full, tmp_path)
    assert is_poorer_than_saved(without_tldr, tmp_path)
    assert not is_poorer_than_saved(full, tmp_path)


def test_a_picture_used_by_several_stories_is_the_sites_own_and_is_dropped() -> None:
    stories = many(3)
    for item, name in zip(stories, ("same", "same", "own"), strict=True):
        item.picture = Picture(f"https://news.com/{name}.jpg", 1200, 630, "News")
    remove_repeated_pictures(stories)
    assert [bool(item.picture) for item in stories] == [False, False, True]


def test_a_page_that_shares_only_a_logo_offers_its_article_pictures() -> None:
    page = """<meta property="og:image" content="/logo.png"><article>
      <img src="/avatar.jpg"><img src="/chart.png"><img data-src="https://cdn.com/lab.jpg"></article>"""
    assert picture_urls(page, "https://news.com/story") == [
        "https://news.com/chart.png",
        "https://cdn.com/lab.jpg",
    ]
