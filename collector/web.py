"""Downloads pages safely: secure public addresses only, with size and time limits."""

import ipaddress
from dataclasses import dataclass
from urllib.parse import urlsplit

import requests

from collector.settings import LARGEST_DOWNLOAD_BYTES, REQUEST_TIMEOUT_SECONDS, USER_AGENT


@dataclass
class Page:
    url: str  # where the request ended up, after any redirects
    status: int
    content: bytes


def is_safe_address(url: str) -> bool:
    """Allows only https links to named public sites, never this computer or its network."""
    parts = urlsplit(url)
    host = parts.hostname or ""
    if parts.scheme != "https" or "." not in host or host.endswith((".local", ".internal")):
        return False
    try:
        ipaddress.ip_address(host)
    except ValueError:
        return True
    return False


def download(url: str, largest_bytes: int = LARGEST_DOWNLOAD_BYTES) -> Page:
    """Downloads a page, stopping at the size limit.

    Raises requests.RequestException when the site can't be reached.
    """
    if not is_safe_address(url):
        raise requests.exceptions.InvalidURL(f"Refusing to open {url}")
    with requests.get(
        url,
        headers={"User-Agent": USER_AGENT},
        timeout=REQUEST_TIMEOUT_SECONDS,
        stream=True,
    ) as response:
        if not is_safe_address(response.url):
            raise requests.exceptions.InvalidURL(f"{url} led to an unsafe address")
        content = b""
        for chunk in response.iter_content(65_536):
            content += chunk
            if len(content) >= largest_bytes:
                break
        return Page(response.url, response.status_code, content[:largest_bytes])


def download_or_fail(url: str) -> bytes:
    """Downloads a page and treats an error page as a failure. Tries twice."""
    try:
        page = download(url)
    except (requests.ConnectionError, requests.Timeout):
        page = download(url)
    if page.status != 200:
        raise requests.HTTPError(f"{url} answered {page.status}")
    return page.content
