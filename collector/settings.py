"""Everything you might want to change, in one place."""

from dataclasses import dataclass
from pathlib import Path
from zoneinfo import ZoneInfo

TIMEZONE = ZoneInfo("America/Sao_Paulo")
DATA_FOLDER = Path(__file__).parent.parent / "data"

# Every story carries a topic, so other kinds of news can be added later.
TOPIC = "ai"

TLDR_FEED = "https://tldr.tech/api/rss/ai"

# How old news may be. TLDR skips weekends and holidays, so its last issue can be older.
NEWS_MAX_AGE_HOURS = 36
TLDR_MAX_AGE_DAYS = 3

STORIES_PER_FEED = 3
STORIES_BEYOND_TLDR = 15

# Fewer stories than this means something is wrong, so the edition isn't saved.
FEWEST_STORIES = 5

# Runs start just after midnight, when there may be little news yet. A missing edition only
# counts as a failure from this hour on.
EDITION_DUE_HOUR = 11

# Stories already printed in this many past days are not printed again.
REPEAT_CHECK_DAYS = 14

REQUEST_TIMEOUT_SECONDS = 15
DOWNLOAD_SECONDS = 30  # for one whole download, however slowly it arrives
LARGEST_DOWNLOAD_BYTES = 6_000_000
LARGEST_ARTICLE_PAGE_BYTES = 3_000_000
LARGEST_PICTURE_BYTES = 2_000_000
USER_AGENT_NAME = "DailyModelReader"
USER_AGENT = f"Mozilla/5.0 (compatible; {USER_AGENT_NAME}/1.0; personal news reader)"

# Anything with fewer characters is a teaser rather than a full article.
SHORTEST_ARTICLE = 1_200

# TLDR links here to a page about a paper, not to the paper itself.
SITES_WITHOUT_ARTICLES = {"arxiv.org"}


@dataclass(frozen=True)
class Feed:
    """A news source.

    shares_full_articles: the source puts whole articles in its feed for readers.
    covers_other_topics: only stories that mention AI are kept.
    """

    name: str
    url: str
    shares_full_articles: bool = False
    covers_other_topics: bool = False


FEEDS = [
    Feed("OpenAI", "https://openai.com/news/rss.xml"),
    Feed("Google DeepMind", "https://deepmind.google/blog/rss.xml"),
    Feed("Google", "https://blog.google/technology/ai/rss/"),
    Feed("Hugging Face", "https://huggingface.co/blog/feed.xml"),
    Feed(
        "Microsoft Research",
        "https://www.microsoft.com/en-us/research/feed/",
        shares_full_articles=True,
        covers_other_topics=True,
    ),
    Feed("The Verge", "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml"),
    Feed("TechCrunch", "https://techcrunch.com/category/artificial-intelligence/feed/"),
    Feed("Ars Technica", "https://arstechnica.com/ai/feed/"),
    Feed("Wired", "https://www.wired.com/feed/tag/ai/latest/rss"),
    Feed("The Decoder", "https://the-decoder.com/feed/"),
    Feed(
        "MIT Technology Review",
        "https://www.technologyreview.com/topic/artificial-intelligence/feed",
        shares_full_articles=True,
    ),
    Feed("Import AI", "https://importai.substack.com/feed", shares_full_articles=True),
    Feed("Interconnects", "https://www.interconnects.ai/feed", shares_full_articles=True),
    Feed("Latent Space", "https://www.latent.space/feed", shares_full_articles=True),
    Feed("Ben’s Bites", "https://www.bensbites.com/feed", shares_full_articles=True),
    Feed("The Rundown", "https://www.therundown.ai/feed"),
    Feed("Simon Willison", "https://simonwillison.net/atom/everything/", covers_other_topics=True),
]

# Friendly names for sites TLDR often links to. Others show their web address.
SITE_NAMES = {
    "anthropic.com": "Anthropic",
    "arxiv.org": "arXiv",
    "axios.com": "Axios",
    "bloomberg.com": "Bloomberg",
    "cohere.com": "Cohere",
    "deepmind.google": "Google DeepMind",
    "epoch.ai": "Epoch AI",
    "github.com": "GitHub",
    "huggingface.co": "Hugging Face",
    "nytimes.com": "The New York Times",
    "openai.com": "OpenAI",
    "quantamagazine.org": "Quanta Magazine",
    "research.google": "Google Research",
    "techcrunch.com": "TechCrunch",
    "testingcatalog.com": "TestingCatalog",
    "theverge.com": "The Verge",
    "thinkingmachines.ai": "Thinking Machines",
    "tldr.tech": "TLDR AI",
    "x.com": "X",
}
