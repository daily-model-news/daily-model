"""Decides which section of the edition a story belongs in, using word patterns."""

import re

from collector.models import Section

# Checked in this order, and the first match wins.
HEADLINE_PATTERNS: list[tuple[Section, str]] = [
    (
        "policy",
        r"law|lawsuit|sues?|sued|court|regulat\w*|senate|congress|government|ban(?:s|ned)?|"
        r"policy|copyright|safety|encryption|pentagon|military|election|cliff|pause",
    ),
    (
        "business",
        r"rais(?:es|ed|ing)|funding|valuation|acqui\w+|merger|combination|ipo|revenue|"
        r"earnings|billion|million|stock|shares|investors?|layoffs?|buildout|chips?|data cent\w+",
    ),
    (
        "research",
        r"research\w*|study|paper|benchmark\w*|mathematics|math|theorem|proofs?|"
        r"molecul\w+|scien\w+|training|reward|interpretab\w+|alignment|breakthroughs?",
    ),
    (
        "engineering",
        r"github|open[- ]source|sdk|framework|library|inference|kernel|compiler|"
        r"developers?|coding|code|how to|tutorial|repo|api",
    ),
    (
        "launches",
        r"launch\w*|releas\w+|introduc\w+|unveil\w*|announc\w+|debuts?|now available|"
        # New abilities count too, such as "Things now works with Claude".
        r"now works? with|can now|now (?:has|have|does|lets?|supports?)|adds|"
        r"gets? smarter|in (?:beta|preview)|roll(?:s|ing) out|(?:latest|newest) (?:\w+ )?models?",
    ),
]


def choose_section(headline: str, summary: str, usual_section: Section | None = None) -> Section:
    """Goes by the headline, then the source's usual section, then the summary.

    Stories that match nothing, such as opinion pieces, go under "more".
    """
    from_headline = first_match(headline)
    return from_headline or usual_section or first_match(summary) or "more"


def first_match(text: str) -> Section | None:
    for section, pattern in HEADLINE_PATTERNS:
        if re.search(rf"\b(?:{pattern})\b", text, re.I):
            return section
    return None
