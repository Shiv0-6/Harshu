"""URL scraper — fetches web content and formats it as fine-tuning training data."""
import re
import time
from urllib.parse import urljoin, urlparse

import httpx

try:
    from bs4 import BeautifulSoup
    _bs4_available = True
except ImportError:
    _bs4_available = False

HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; HarshuAI/1.0)",
    "Accept": "text/html",
}
FETCH_TIMEOUT = 15
MAX_CONTENT = 8000
MAX_URLS_PER_SITE = 20


def _clean_html(html: str) -> tuple[str, str]:
    """Returns (title, cleaned_text)."""
    if not _bs4_available:
        title_m = re.search(r"<title[^>]*>(.*?)</title>", html, re.IGNORECASE | re.DOTALL)
        title = title_m.group(1).strip() if title_m else ""
        text = re.sub(r"<script[^>]*>.*?</script>", "", html, flags=re.DOTALL | re.IGNORECASE)
        text = re.sub(r"<style[^>]*>.*?</style>", "", text, flags=re.DOTALL | re.IGNORECASE)
        text = re.sub(r"<[^>]+>", " ", text)
        text = re.sub(r"\s+", " ", text).strip()
        return title, text[:MAX_CONTENT]

    soup = BeautifulSoup(html, "html.parser")
    title_tag = soup.find("title")
    title = title_tag.get_text().strip() if title_tag else ""

    for tag in soup(["script", "style", "nav", "header", "footer", "aside", "iframe", "noscript", "form", "button"]):
        tag.decompose()

    main = (
        soup.find("main") or soup.find("article") or
        soup.find(id=re.compile(r"content|main|article", re.I)) or
        soup.find(class_=re.compile(r"content|main|article|post|body", re.I)) or
        soup.body
    )
    if main:
        lines = []
        for el in main.find_all(["h1", "h2", "h3", "h4", "p", "li", "td", "pre", "code"]):
            text = el.get_text(separator=" ").strip()
            if text and len(text) > 15:
                prefix = "## " if el.name in ("h1", "h2") else "# " if el.name in ("h3", "h4") else ""
                lines.append(f"{prefix}{text}")
        content = "\n".join(lines)
    else:
        content = soup.get_text(separator="\n")

    content = re.sub(r"\n{3,}", "\n\n", content).strip()
    return title, content[:MAX_CONTENT]


def scrape_url(url: str) -> dict:
    """Scrape a single URL and return structured content."""
    if not url.startswith("http"):
        url = "https://" + url
    try:
        resp = httpx.get(url, headers=HEADERS, timeout=FETCH_TIMEOUT, follow_redirects=True)
        resp.raise_for_status()
        if "text/html" not in resp.headers.get("content-type", ""):
            return {"url": url, "title": "", "content": "", "word_count": 0, "error": "Not HTML"}
        title, content = _clean_html(resp.text)
        word_count = len(content.split())
        return {"url": url, "title": title, "content": content, "word_count": word_count, "error": None}
    except Exception as e:
        return {"url": url, "title": "", "content": "", "word_count": 0, "error": str(e)}


def scrape_multiple(urls: list[str]) -> list[dict]:
    results = []
    for url in urls[:MAX_URLS_PER_SITE]:
        results.append(scrape_url(url))
        time.sleep(0.5)
    return results


def discover_links(base_url: str, max_links: int = 10) -> list[str]:
    """Discover internal links on a page (for crawling a site)."""
    if not _bs4_available:
        return []
    try:
        resp = httpx.get(base_url, headers=HEADERS, timeout=FETCH_TIMEOUT, follow_redirects=True)
        soup = BeautifulSoup(resp.text, "html.parser")
        base_domain = urlparse(base_url).netloc
        links = set()
        for a in soup.find_all("a", href=True):
            href = a["href"]
            full = urljoin(base_url, href)
            parsed = urlparse(full)
            if parsed.netloc == base_domain and parsed.scheme in ("http", "https"):
                clean = parsed._replace(fragment="").geturl()
                links.add(clean)
            if len(links) >= max_links:
                break
        return list(links)[:max_links]
    except Exception:
        return []


def format_as_training(pages: list[dict], fmt: str = "completion") -> list[dict]:
    """Convert scraped pages into fine-tuning training entries."""
    entries = []
    for page in pages:
        content = page.get("content", "").strip()
        title = page.get("title", "").strip()
        url = page.get("url", "")
        if not content or page.get("error"):
            continue

        if fmt == "completion":
            # Raw text format — model learns the domain knowledge
            text = f"{title}\n\n{content}" if title else content
            entries.append({"text": text})

        elif fmt == "alpaca":
            # Q&A pairs — split content into chunks, model learns to answer about the topic
            chunks = _split_into_chunks(content, 600)
            if title:
                entries.append({
                    "instruction": f"What is '{title}' about?",
                    "input": "",
                    "output": chunks[0] if chunks else content[:300],
                })
            for chunk in chunks[1:4]:
                entries.append({
                    "instruction": f"Tell me more about {title or 'this topic'}.",
                    "input": url,
                    "output": chunk,
                })

        elif fmt == "chat":
            chunks = _split_into_chunks(content, 800)
            for chunk in chunks[:3]:
                entries.append({
                    "conversations": [
                        {"role": "user", "content": f"What do you know about {title or 'this'}?"},
                        {"role": "assistant", "content": chunk},
                    ]
                })

    return entries


def _split_into_chunks(text: str, chunk_size: int = 600) -> list[str]:
    paragraphs = [p.strip() for p in re.split(r"\n{2,}", text) if p.strip()]
    chunks = []
    current = ""
    for para in paragraphs:
        if len(current) + len(para) < chunk_size:
            current = (current + "\n\n" + para).strip()
        else:
            if current:
                chunks.append(current)
            current = para
    if current:
        chunks.append(current)
    return chunks or [text[:chunk_size]]
