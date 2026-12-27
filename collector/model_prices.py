"""Finds what models cost and which are new, using models.dev. Nothing here uses the internet."""

import re
from collections import Counter
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any, TypeVar

from collector.model_check import LARGEST_NUMBER, is_day, is_plain_text
from collector.model_scores import ScoredModel, best_of_each
from collector.models import NewModel, PricedModel
from collector.settings import (
    COMPANIES,
    FEWEST_SELLERS,
    MOST_NEW_MODELS,
    NEW_MODEL_DAYS,
    VERSION_ENDINGS,
)

Item = TypeVar("Item")
Price = tuple[float, float]  # read, then written, in dollars per million tokens


@dataclass
class ListedModel:
    """One model, as the companies selling it describe it."""

    id: str
    name: str
    company: str
    is_open: bool
    date: str
    seller_count: int
    price: Price | None
    is_makers_price: bool


def read_listings(price_lists: dict[str, Any]) -> list[ListedModel]:
    """Gathers every seller's entry for the same model. An entry in an odd shape is skipped."""
    makers = {company.price_name: company for company in COMPANIES}
    entries: dict[str, list[tuple[str, dict[str, Any]]]] = {}
    for seller, details in price_lists.items():
        for entry in details["models"].values():
            if is_usable(entry) and entry["canonical_model_id"].split("/")[0] in makers:
                entries.setdefault(entry["canonical_model_id"], []).append((seller, entry))

    listings = []
    for model_id, offers in entries.items():
        company = makers[model_id.split("/")[0]]
        makers_prices = [read_price(entry) for seller, entry in offers if seller in company.sellers]
        makers_price = most_common([price for price in makers_prices if price])
        price = makers_price or most_common(
            [price for _, entry in offers if (price := read_price(entry))]
        )
        listings.append(
            ListedModel(
                id=model_id,
                name=most_common([entry["name"] for _, entry in offers]) or model_id,
                company=company.id,
                is_open=most_common([entry.get("open_weights") is True for _, entry in offers])
                or False,
                date=most_common([entry["release_date"] for _, entry in offers]) or "",
                seller_count=len({seller for seller, _ in offers}),
                price=price,
                is_makers_price=makers_price is not None,
            )
        )
    return listings


def is_usable(entry: Any) -> bool:
    """True for a model that writes text and is described the way models.dev usually does."""
    if not isinstance(entry, dict) or not isinstance(entry.get("modalities"), dict):
        return False
    texts = [entry.get(part) for part in ("canonical_model_id", "name", "release_date")]
    if not all(isinstance(text, str) for text in texts):
        return False
    model_id, name, release_date = map(str, texts)
    is_proper = "/" in model_id and is_plain_text(name) and is_day(release_date)
    return is_proper and entry["modalities"].get("output") == ["text"]


def read_price(entry: dict[str, Any]) -> Price | None:
    """Some plans list a price of zero because a subscription covers it. That isn't a price."""
    cost = entry.get("cost")
    if not isinstance(cost, dict):
        return None
    read, written = cost.get("input"), cost.get("output")
    if not isinstance(read, int | float) or not isinstance(written, int | float):
        return None
    is_price = 0 < read <= LARGEST_NUMBER and 0 < written <= LARGEST_NUMBER
    return (float(read), float(written)) if is_price else None


def most_common(items: list[Item]) -> Item | None:
    return Counter(items).most_common(1)[0][0] if items else None


def match_listings(
    models: list[ScoredModel], listings: list[ListedModel]
) -> dict[str, ListedModel]:
    """Finds the listing of each scored model, by the model's name."""
    by_name = {
        (listing.company, plain_name(name)): listing
        for listing in listings
        for name in (listing.id.split("/")[1], listing.name)
    }
    return {
        model.name: listing
        for model in models
        if (listing := by_name.get((model.company, plain_name(model.name))))
    }


def mark_open(models: list[ScoredModel], found: dict[str, ListedModel]) -> None:
    """Some models open up after they were tested, so the sellers know better."""
    for model in models:
        model.is_open = model.is_open or (model.name in found and found[model.name].is_open)


def price_leaders(models: list[ScoredModel], found: dict[str, ListedModel]) -> list[PricedModel]:
    """Each company's best model that has a price."""
    leaders = best_of_each(
        [item for item in models if item.name in found and found[item.name].price]
    )
    return [
        PricedModel(
            model.name,
            model.company,
            model.is_open,
            round(model.overall, 1),
            read_price=price[0],
            written_price=price[1],
            is_makers_price=found[model.name].is_makers_price,
        )
        for model in leaders
        if (price := found[model.name].price)
    ]


def plain_name(name: str) -> str:
    """The same model is written "Qwen4-Max", "Qwen4 Max" and "Qwen 4 Max"."""
    words = [company.name for company in COMPANIES] + ["preview"]
    without = re.sub("|".join(re.escape(word) for word in words), "", name, flags=re.I)
    return re.sub(r"[^a-z0-9]", "", (without if re.search(r"\w", without) else name).lower())


def list_newest(listings: list[ListedModel], today: date) -> list[NewModel]:
    """Recent releases, newest first. Versions of the same release are listed once."""
    oldest = (today - timedelta(days=NEW_MODEL_DAYS)).isoformat()
    recent = [
        item
        for item in listings
        if oldest <= item.date <= today.isoformat() and item.seller_count >= FEWEST_SELLERS
    ]
    releases = [
        item
        for item in recent
        if not item.name.lower().endswith(VERSION_ENDINGS)
        and not any(is_version_of(item, other) for other in recent)
    ]
    releases.sort(key=lambda item: (item.date, item.seller_count), reverse=True)
    return [
        NewModel(
            item.date,
            item.name,
            item.company,
            item.is_open,
            item.price[0] if item.price else None,
            item.price[1] if item.price else None,
        )
        for item in releases[:MOST_NEW_MODELS]
    ]


def is_version_of(item: ListedModel, other: ListedModel) -> bool:
    """Such as "Kimi K3.1 Pro Highspeed", which came out with "Kimi K3.1 Pro"."""
    return item.date == other.date and item.name.lower().startswith(f"{other.name.lower()} ")
