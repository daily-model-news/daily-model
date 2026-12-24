"""Reading a TLDR issue, and finding its big stories."""

from datetime import date

from collector.big_stories import mark_big_stories
from collector.models import TldrIssue
from collector.tldr import read_issue

ISSUE_URL = "https://tldr.tech/ai/2026-01-05"


def item(headline: str, summary: str, url: str) -> str:
    return (
        f'<article><a href="{url}?utm_source=tldrai"><h3>{headline}</h3></a>'
        f'<div class="newsletter-html">{summary}</div></article>'
    )


SAMPLE_ISSUE = f"""
<h1>TLDR AI 2026-01-05</h1>
<h2>Acme sound gen 📢, Moving Pictures 🎬, taming robots 🔐</h2>
<section></section>
<section><header><div>🚀</div><h3>Headlines &amp; Launches</h3></header>
  {item("Best CRM Ever (Sponsor)", "Buy it.", "https://ads.example.com/crm")}
  {item("Acme’s Moving Pictures (4 minute read)", "Animated films.", "https://acme.com/film")}
  {item("Sound Card (3 minute read)", "Acme adds sound <b>generation</b>.", "https://acme.com/s")}
</section>
<section><header><h3>Engineering &amp; Research</h3></header>
  {item("acme/tool (GitHub Repo)", "A small tool.", "https://github.com/acme/tool")}
  {item("Taming Robots at Home (4 hour read)", "Robots behave.", "https://lab.org/robots")}
</section>
"""


def sample_issue() -> TldrIssue:
    return read_issue(SAMPLE_ISSUE, date(2026, 1, 5), ISSUE_URL)


def test_reads_stories_and_leaves_out_sponsors() -> None:
    assert [story.headline for story in sample_issue().stories] == [
        "Acme’s Moving Pictures",
        "Sound Card",
        "acme/tool",
        "Taming Robots at Home",
    ]


def test_keeps_the_summary_and_a_clean_link_to_the_source() -> None:
    story = sample_issue().stories[1]
    assert story.summary == "Acme adds sound generation."
    assert [link.url for link in story.links] == ["https://acme.com/s", ISSUE_URL]


def test_big_stories_are_those_named_in_the_issue_headline() -> None:
    issue = sample_issue()
    big = mark_big_stories(issue)
    assert [story.headline for story in big] == [
        "Sound Card",
        "Acme’s Moving Pictures",
        "Taming Robots at Home",
    ]
    assert not issue.stories[2].is_big


def test_an_unmatched_headline_marks_nothing() -> None:
    issue = sample_issue()
    issue.title = "Quantum toasters 🍞"
    assert mark_big_stories(issue) == []
