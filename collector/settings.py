"""Everything you might want to change, in one place."""

from dataclasses import dataclass
from pathlib import Path
from zoneinfo import ZoneInfo

# The clock the job follows. The app follows the phone's own clock.
TIMEZONE = ZoneInfo("America/Denver")
DATA_FOLDER = Path(__file__).parent.parent / "data"
LOCKED_FOLDER_NAME = "locked"  # inside the data folder

# Every story carries a topic, so other kinds of news can be added later.
TOPIC = "ai"

TLDR_FEED = "https://tldr.tech/api/rss/ai"

# How old news may be, in hours. When a quiet day gives too few stories, the next age is tried,
# so no day is empty.
NEWS_MAX_AGES = (36, 72, 168)
# TLDR skips weekends and holidays, so its last issue can be older.
TLDR_MAX_AGE_DAYS = 3

STORIES_PER_FEED = 3
STORIES_BEYOND_TLDR = 15

# Something many people are talking about needs at least this many sites reporting it.
FEWEST_DISCUSSION_SOURCES = 2
# Older stories read from each feed, only to see whether several sources cover a discussion.
EXTRA_DISCUSSIONS_PER_FEED = 5

# Every edition has at least this many. Fewer, even after looking a week back, means that
# something is wrong, so the edition isn't saved.
FEWEST_STORIES = 10

# From this hour on, a run prepares tomorrow's edition, so it is ready before the phone's midnight.
NEXT_EDITION_HOUR = 17
# From this hour on, a day without an edition counts as a failure.
EDITION_DUE_HOUR = 9

# Stories already printed in this many past days are not printed again.
REPEAT_CHECK_DAYS = 14

# Editions are removed after this many days. Stories saved on the phone stay.
KEEP_EDITIONS_DAYS = 365

REQUEST_TIMEOUT_SECONDS = 15
DOWNLOAD_SECONDS = 30  # for one whole download, however slowly it arrives
LARGEST_DOWNLOAD_BYTES = 6_000_000
LARGEST_ARTICLE_PAGE_BYTES = 3_000_000
LARGEST_PICTURE_BYTES = 2_000_000
USER_AGENT_NAME = "DailyModelReader"
USER_AGENT = f"Mozilla/5.0 (compatible; {USER_AGENT_NAME}/1.0; personal news reader)"

# Anything with fewer characters is a teaser rather than a full article.
SHORTEST_ARTICLE = 1_200
# In characters, more than an hour of reading. A longer one would be slow to open on a phone.
LONGEST_ARTICLE = 100_000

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

# --- The Models tab ---

# Epoch AI tests models and shares the results. Free to use when Epoch AI is credited.
MODEL_SCORES_URL = "https://epoch.ai/data/benchmark_data.zip"
# An open list of what every company charges, and when each model came out.
MODEL_PRICES_URL = "https://models.dev/api.json"
LARGEST_MODEL_DOWNLOAD_BYTES = 25_000_000


@dataclass(frozen=True)
class Company:
    """A company that makes models.

    id: names its symbol in web/design/company-symbols.js.
    score_name: what Epoch AI calls it.
    price_name: what models.dev calls it.
    sellers: where it sells its own models, on models.dev.
    """

    id: str
    name: str
    score_name: str
    price_name: str
    sellers: tuple[str, ...]


COMPANIES = [
    Company("openai", "OpenAI", "OpenAI", "openai", ("openai",)),
    Company("anthropic", "Anthropic", "Anthropic", "anthropic", ("anthropic",)),
    Company("google", "Google", "Google DeepMind", "google", ("google",)),
    Company("meta", "Meta", "Meta AI", "meta", ("meta",)),
    Company("xai", "xAI", "xAI", "xai", ("xai",)),
    Company("mistral", "Mistral", "Mistral AI", "mistral", ("mistral",)),
    Company("moonshot", "Moonshot", "Moonshot", "moonshotai", ("moonshotai",)),
    Company("alibaba", "Alibaba", "Alibaba", "alibaba", ("alibaba",)),
    Company("deepseek", "DeepSeek", "DeepSeek", "deepseek", ("deepseek",)),
    Company("tencent", "Tencent", "Tencent", "tencent", ("tencent-tokenhub",)),
    Company("zai", "Z.ai", "Z.ai (Zhipu AI)", "zhipuai", ("zai", "zhipuai")),
    Company(
        "thinkingmachines",
        "Thinking Machines",
        "Thinking Machines",
        "thinkingmachines",
        ("thinkingmachines",),
    ),
    Company("amazon", "Amazon", "Amazon", "amazon", ()),
    Company("minimax", "MiniMax", "MiniMax", "minimax", ("minimax",)),
    Company("nvidia", "Nvidia", "Nvidia", "nvidia", ("nvidia",)),
]


@dataclass(frozen=True)
class TaskGroup:
    """Public tests of the same kind of work.

    tests: each file in Epoch AI's download, with the column that holds the score.
    """

    id: str
    name: str
    covers: str
    tests: dict[str, str]


BEST_SCORE = "Best score (across scorers)"

# The pills in Compare. Keep to five or fewer, so they fit on one line.
TASK_GROUPS = [
    TaskGroup(
        "coding",
        "Coding",
        "Writing and fixing software",
        {
            "cursorbench_external.csv": "Score",
            "deepswe_external.csv": "Pass@1",
            "scicode_external.csv": "Score",
            "frontiercode_external.csv": "Main score",
            "frontierswe_external.csv": "Score",
            "mirrorcode.csv": BEST_SCORE,
            "ale_bench_external.csv": "Performance",
        },
    ),
    TaskGroup(
        "reasoning",
        "Reasoning",
        "Math, science and puzzles",
        {
            "arc_agi_2_external.csv": "Score",
            "simplebench_external.csv": "Score (AVG@5)",
            "mystery_game_puzzles.csv": BEST_SCORE,
            "frontiermath_tiers_1_3_v2.csv": BEST_SCORE,
            "critpt_v2_external.csv": "Accuracy",
            "gpqa_diamond.csv": BEST_SCORE,
            "otis_mock_aime_2024_2025.csv": BEST_SCORE,
        },
    ),
    TaskGroup(
        "work",
        "Work",
        "Office tasks, documents and running a business",
        {
            "apex_agents_external.csv": "Pass@1 score",
            "gdp_pdf_external.csv": "GDP.pdf score",
            "vending_bench_2_external.csv": "Score",
            "rli_external.csv": "Score",
        },
    ),
    TaskGroup(
        "design",
        "Design",
        "Building websites, floor plans and assembly",
        {
            "webdev_arena_external.csv": "Arena Score",
            "blueprint_bench_2_external.csv": "Score",
            "furniture_assembly.csv": BEST_SCORE,
        },
    ),
]

# Models are compared with this many of the best ones overall.
MODELS_COMPARED = 60
# One good result could be luck, so a model needs this many tests to be ranked.
FEWEST_TESTS = 2
RECORDS_SINCE = "2025-01-01"
NEW_MODEL_DAYS = 60
MOST_NEW_MODELS = 60
# Sold in fewer places than this, a listing is usually a variant rather than a release.
FEWEST_SELLERS = 4
# Endings that mark a special version of a model rather than a new one.
VERSION_ENDINGS = ("fast", "highspeed", "healthcare", "legal", "customtools")
