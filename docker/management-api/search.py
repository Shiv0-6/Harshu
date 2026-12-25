"""Web search and page fetching for real-time RAG context."""
import re
import time
from urllib.parse import urlparse

import httpx

try:
    from duckduckgo_search import DDGS
    _ddgs_available = True
except ImportError:
    _ddgs_available = False

try:
    from bs4 import BeautifulSoup
    _bs4_available = True
except ImportError:
    _bs4_available = False

HEADERS = {
    "User-Agent": "Mozilla/5.0 (compatible; HarshuAI/1.0)",
    "Accept": "text/html,application/xhtml+xml",
    "Accept-Language": "en-US,en;q=0.9",
}
FETCH_TIMEOUT = 10
MAX_PAGE_CHARS = 4000


def web_search(query: str, max_results: int = 5) -> list[dict]:
    """Search DuckDuckGo and return results with title, url, snippet."""
    if not _ddgs_available:
        return _fallback_search(query, max_results)
    try:
        results = []
        with DDGS() as ddgs:
            for r in ddgs.text(query, max_results=max_results):
                results.append({
                    "title": r.get("title", ""),
                    "url": r.get("href", ""),
                    "snippet": r.get("body", ""),
                })
        return results
    except Exception as e:
        return [{"title": "Search error", "url": "", "snippet": str(e)}]


def _fallback_search(query: str, max_results: int) -> list[dict]:
    """Fallback using DuckDuckGo instant answer API."""
    try:
        resp = httpx.get(
            "https://api.duckduckgo.com/",
            params={"q": query, "format": "json", "no_redirect": "1", "no_html": "1"},
            headers=HEADERS,
            timeout=FETCH_TIMEOUT,
        )
        data = resp.json()
        results = []
        if data.get("AbstractText"):
            results.append({
                "title": data.get("Heading", ""),
                "url": data.get("AbstractURL", ""),
                "snippet": data["AbstractText"][:500],
            })
        for topic in data.get("RelatedTopics", [])[:max_results - 1]:
            if isinstance(topic, dict) and topic.get("Text"):
                results.append({
                    "title": topic.get("Text", "")[:80],
                    "url": topic.get("FirstURL", ""),
                    "snippet": topic.get("Text", "")[:300],
                })
        return results[:max_results]
    except Exception as e:
        return [{"title": "Search unavailable", "url": "", "snippet": str(e)}]


def fetch_page(url: str) -> dict:
    """Fetch a URL and return cleaned text content."""
    if not url or not url.startswith("http"):
        return {"url": url, "title": "", "content": "", "error": "Invalid URL"}
    try:
        resp = httpx.get(url, headers=HEADERS, timeout=FETCH_TIMEOUT, follow_redirects=True)
        resp.raise_for_status()
        content_type = resp.headers.get("content-type", "")
        if "text/html" not in content_type and "text/plain" not in content_type:
            return {"url": url, "title": "", "content": "", "error": f"Unsupported content type: {content_type}"}

        text = _clean_html(resp.text) if _bs4_available else _strip_tags(resp.text)
        title = _extract_title(resp.text)
        return {
            "url": url,
            "title": title,
            "content": text[:MAX_PAGE_CHARS],
            "full_length": len(text),
            "error": None,
        }
    except Exception as e:
        return {"url": url, "title": "", "content": "", "error": str(e)}


def _clean_html(html: str) -> str:
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "nav", "header", "footer", "aside", "iframe", "noscript"]):
        tag.decompose()
    # Try to get main content area first
    main = soup.find("main") or soup.find("article") or soup.find(id="content") or soup.find(class_="content") or soup.body
    text = main.get_text(separator="\n") if main else soup.get_text(separator="\n")
    lines = [l.strip() for l in text.splitlines() if l.strip() and len(l.strip()) > 20]
    return "\n".join(lines)


def _strip_tags(html: str) -> str:
    text = re.sub(r"<script[^>]*>.*?</script>", "", html, flags=re.DOTALL | re.IGNORECASE)
    text = re.sub(r"<style[^>]*>.*?</style>", "", text, flags=re.DOTALL | re.IGNORECASE)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def _extract_title(html: str) -> str:
    m = re.search(r"<title[^>]*>(.*?)</title>", html, re.IGNORECASE | re.DOTALL)
    return m.group(1).strip() if m else ""


def search_and_build_context(query: str, max_results: int = 3, fetch_pages: bool = False) -> str:
    """Search the web and return a formatted context string for prompt injection."""
    results = web_search(query, max_results=max_results)
    if not results:
        return ""

    lines = [f"[Web Search Results for: {query}]"]
    for i, r in enumerate(results, 1):
        lines.append(f"\n{i}. {r['title']}")
        if r.get("url"):
            lines.append(f"   Source: {r['url']}")
        lines.append(f"   {r['snippet']}")

        if fetch_pages and r.get("url"):
            page = fetch_page(r["url"])
            if page.get("content") and not page.get("error"):
                lines.append(f"   Full content: {page['content'][:800]}")

    return "\n".join(lines)
