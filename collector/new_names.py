"""Lists names in recent stories that the glossary doesn't explain yet.

Run it with: python -m collector.new_names
It finds names by how they are written, such as "vLLM" or a capital letter in the middle of a
sentence. It can't tell a product from a person, so whoever adds explanations chooses.

The list is public, unlike the editions, so it holds only the names and how often they appear.
Names come from web pages, which may be hostile. Keeping them short leaves no room for a message.
"""

import json
import re
from collections import Counter
from pathlib import Path
from typing import Any

from collector.secret_shapes import looks_secret
from collector.settings import DATA_FOLDER

GLOSSARY_FILE = Path(__file__).parent.parent / "web" / "glossary.json"
IGNORED_FILE = Path(__file__).parent / "ignored_names.txt"

RECENT_EDITIONS = 14
MOST_NAMES = 60
LONGEST_NAME = 30
# A name counts when several stories mention it, or when one story is clearly about it.
FEWEST_STORIES = 2
FEWEST_MENTIONS_IN_ONE_STORY = 4

HEADING_MARK = "## "
NAME_WORD = r"[A-Z][\w.+-]*[\w+]"
# Up to three capitalized words that follow a small letter, so not the start of a sentence.
NAME_IN_SENTENCE = re.compile(rf"(?<=[a-z,] )({NAME_WORD}(?: {NAME_WORD}){{0,2}})")
# Capitals in unusual places, as in "vLLM", "DeepSeek" or "METR".
UNUSUAL_WORD = re.compile(r"(?<![\w.-])(?=[\w.+-]*(?:[a-z][A-Z]|[A-Z]{2}))([^\W\d_][\w.+-]*[\w+])")
# "Kimi K3.2 Flash" and "Qwen4-35B" are versions of a name rather than new ones.
VERSION = re.compile(r"(?:[ -][A-Za-z]{0,3}\d.*|(?<=[a-z])\d[\d.]*(?:-.*)?)$")
NUMBERED = re.compile(r"^\d|^[A-Z]{1,4}\d[\d.]*(?: |$)")
# "AI-generated" describes something. It isn't a name.
DESCRIPTION = re.compile(r"^AI-[a-z]")


def main() -> None:
    editions = sorted((DATA_FOLDER / "editions").glob("*.json"))[-RECENT_EDITIONS:]
    stories = [story for path in editions for story in json.loads(path.read_text())["stories"]]
    names = find_new_names(stories, load_known_wordings(), load_ignored_names())
    path = DATA_FOLDER / "new-names.json"
    # The step that reads web pages can write in this folder, so nothing it left is reused.
    path.unlink(missing_ok=True)
    path.write_text(json.dumps(names, ensure_ascii=False, indent=2) + "\n")
    print(f"Found {len(names)} names the glossary doesn't explain")


def find_new_names(
    stories: list[dict[str, Any]], known: set[str], ignored: set[str]
) -> list[dict[str, Any]]:
    """The names in most stories come first."""
    story_counts: Counter[str] = Counter()
    mention_counts: Counter[str] = Counter()
    most_in_one_story: Counter[str] = Counter()
    ordinary_words: set[str] = set()
    for story in stories:
        texts = [story["headline"], story["summary"], *story["article"]]
        found = Counter(name for text in texts for name in names_in(text))
        story_counts.update(found.keys())
        mention_counts.update(found)
        most_in_one_story |= found
        ordinary_words.update(re.findall(r"\b[a-z]+\b", " ".join(texts)))

    skipped = {word.lower() for word in known | ignored}
    chosen = [
        name
        for name in story_counts
        if (
            story_counts[name] >= FEWEST_STORIES
            or most_in_one_story[name] >= FEWEST_MENTIONS_IN_ONE_STORY
        )
        and name.lower() not in ordinary_words
        and not contains_any(name, skipped)
    ]
    chosen.sort(key=lambda name: (-story_counts[name], -mention_counts[name], name))
    return [
        {"name": name, "stories": story_counts[name], "mentions": mention_counts[name]}
        for name in chosen[:MOST_NAMES]
    ]


def names_in(text: str) -> list[str]:
    if text.startswith(HEADING_MARK):
        return []  # Every word of a heading may start with a capital.
    text = text.replace("‑", "-")
    in_sentences = NAME_IN_SENTENCE.findall(text)
    already_found = " ".join(in_sentences).split()
    unusual = [word for word in UNUSUAL_WORD.findall(text) if word not in already_found]
    names = [VERSION.sub("", name).strip(" .-") for name in in_sentences + unusual]
    return [name for name in names if is_likely_name(name)]


def is_likely_name(name: str) -> bool:
    if looks_secret(name):
        return False
    return 3 <= len(name) <= LONGEST_NAME and not (NUMBERED.match(name) or DESCRIPTION.match(name))


def contains_any(name: str, skipped: set[str]) -> bool:
    """True when the name, or any run of words in it, is already known or ignored."""
    words = re.split(r"[ -]", name.lower())
    runs = {
        " ".join(words[start:end])
        for start in range(len(words))
        for end in range(start + 1, len(words) + 1)
    }
    return bool(runs & {word.replace("-", " ") for word in skipped})


def load_known_wordings() -> set[str]:
    glossary = json.loads(GLOSSARY_FILE.read_text())
    return {wording for entry in glossary for wording in [entry["name"], *entry["finds"]]}


def load_ignored_names() -> set[str]:
    lines = IGNORED_FILE.read_text().splitlines()
    return {line.strip() for line in lines if line.strip() and not line.startswith("#")}


if __name__ == "__main__":
    main()
