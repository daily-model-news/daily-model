"""Downloads pages safely.

Any page could be hostile, so each download has limits it can't get around: secure public
sites only, checked again at every redirect, with a firm limit on both size and total time.
"""

import ipaddress
import socket
import threading
import zlib
from dataclasses import dataclass
from urllib.parse import urljoin, urlsplit

import certifi
import urllib3

from collector.settings import (
    DOWNLOAD_SECONDS,
    LARGEST_DOWNLOAD_BYTES,
    REQUEST_TIMEOUT_SECONDS,
    USER_AGENT,
)

REDIRECTS = {301, 302, 303, 307, 308}
MOST_REDIRECTS = 6
PIECE_BYTES = 16_384

connections = urllib3.PoolManager(
    ca_certs=certifi.where(),
    # Compressed pages can swell enormously, so plain ones are asked for.
    headers={"User-Agent": USER_AGENT, "Accept": "*/*", "Accept-Encoding": "identity"},
    timeout=REQUEST_TIMEOUT_SECONDS,
    retries=False,
)


class DownloadError(Exception):
    """The page couldn't be downloaded. It may work another time."""


class UnsafeAddressError(DownloadError):
    """The address, or somewhere it redirects to, must not be opened."""


@dataclass
class Page:
    url: str  # where the request ended up, after any redirects
    status: int
    content: bytes


def download(url: str, largest_bytes: int = LARGEST_DOWNLOAD_BYTES) -> Page:
    """Downloads a page, stopping at the size limit. Raises only DownloadError."""
    results: list[Page | DownloadError] = []

    def work() -> None:
        try:
            results.append(follow_redirects(url, largest_bytes))
        except DownloadError as problem:
            results.append(problem)
        except Exception as problem:  # Hostile addresses can fail in many ways.
            results.append(DownloadError(f"{type(problem).__name__}: {problem}"))

    # Ordinary timeouts restart whenever a byte arrives, so a site could drip bytes forever.
    # Waiting on a thread gives a limit that nothing the site does can extend.
    worker = threading.Thread(target=work, daemon=True)
    worker.start()
    worker.join(DOWNLOAD_SECONDS)
    if not results:
        raise DownloadError("the site took too long")
    if isinstance(results[0], DownloadError):
        raise results[0]
    return results[0]


def follow_redirects(url: str, largest_bytes: int) -> Page:
    for _ in range(MOST_REDIRECTS):
        if not is_safe_address(url):
            raise UnsafeAddressError("the address is not a secure public site")
        if not is_public_site(urlsplit(url).hostname or ""):
            raise UnsafeAddressError("the address belongs to a private network")
        response = connections.request("GET", url, redirect=False, preload_content=False)
        try:
            next_address = response.headers.get("Location")
            if response.status in REDIRECTS and next_address:
                url = as_secure(urljoin(url, next_address))
                continue
            return Page(url, response.status, read_up_to(response, largest_bytes))
        finally:
            response.close()
    raise DownloadError("the site redirected too many times")


def read_up_to(response: urllib3.BaseHTTPResponse, largest_bytes: int) -> bytes:
    """Reads a page and stops at the limit, even if it is compressed to look small."""
    encoding = response.headers.get("Content-Encoding", "identity").lower()
    if encoding not in ("identity", "gzip", "deflate"):
        raise DownloadError(f"the site used an unexpected format ({encoding})")
    # 47 tells zlib to recognize either kind of compression by itself.
    unzip = None if encoding == "identity" else zlib.decompressobj(wbits=47)
    content = b""
    while len(content) < largest_bytes:
        piece = response.read(min(PIECE_BYTES, largest_bytes), decode_content=False)
        if not piece:
            break
        room = largest_bytes - len(content)
        content += unzip.decompress(piece, room) if unzip else piece[:room]
    return content


def as_secure(url: str) -> str:
    return "https://" + url.removeprefix("http://") if url.startswith("http://") else url


def is_safe_address(url: str) -> bool:
    """Allows only https links to named sites, never a bare number or a local name."""
    try:
        parts = urlsplit(url)
        host = parts.hostname or ""
        port = parts.port
    except ValueError:
        return False
    if parts.scheme != "https" or port not in (None, 443) or "." not in host:
        return False
    if host.endswith((".", ".local", ".internal", ".localhost")):
        return False
    try:
        ipaddress.ip_address(host)
    except ValueError:
        return True
    return False


def is_public_site(host: str) -> bool:
    """False when a name leads to this computer, or to its own network."""
    try:
        found = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    except OSError as problem:
        raise DownloadError("the site's name could not be found") from problem
    return all(ipaddress.ip_address(entry[4][0]).is_global for entry in found)


def download_or_fail(url: str, largest_bytes: int = LARGEST_DOWNLOAD_BYTES) -> bytes:
    """Downloads a page and treats an error page as a failure. Tries twice."""
    try:
        page = download(url, largest_bytes)
    except UnsafeAddressError:
        raise
    except DownloadError:
        page = download(url, largest_bytes)
    if page.status != 200:
        raise DownloadError(f"the site answered {page.status}")
    return page.content
