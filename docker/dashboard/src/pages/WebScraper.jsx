import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

const FORMATS = [
  { value: "completion", label: "Completion — raw text (best for knowledge)", desc: "Model learns the domain vocabulary and facts" },
  { value: "alpaca", label: "Alpaca — Q&A pairs (best for factual recall)", desc: "Generates question/answer pairs from each page" },
  { value: "chat", label: "Chat — conversation format", desc: "Wraps content in user/assistant exchanges" },
];

function PageCard({ page }) {
  const [expanded, setExpanded] = useState(false);
  const hasError = !!page.error;

  return (
    <div className={`rounded-xl border p-4 ${hasError ? "border-red-500/20 bg-red-500/[0.03]" : "border-white/[0.06] bg-white/[0.02]"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-zinc-200 truncate">{page.title || page.url}</p>
          <p className="text-xs text-zinc-500 mt-0.5 truncate">{page.url}</p>
          {!hasError && (
            <div className="flex items-center gap-3 mt-1.5">
              <span className="text-xs text-zinc-500">{page.word_count?.toLocaleString()} words</span>
              {page.content && <span className="text-xs text-zinc-600">{page.content.length} chars</span>}
            </div>
          )}
          {hasError && <p className="text-xs text-red-400 mt-1">{page.error}</p>}
        </div>
        {!hasError && page.content && (
          <button onClick={() => setExpanded(!expanded)} className="text-xs text-indigo-400 hover:text-indigo-300 flex-shrink-0">
            {expanded ? "Hide" : "Preview"}
          </button>
        )}
      </div>
      {expanded && page.content && (
        <pre className="mt-3 text-xs text-zinc-400 whitespace-pre-wrap font-mono bg-black/20 p-3 rounded-lg max-h-48 overflow-auto">
          {page.content.slice(0, 1000)}{page.content.length > 1000 ? "\n..." : ""}
        </pre>
      )}
    </div>
  );
}

export default function WebScraper() {
  const [urls, setUrls] = useState("");
  const [crawl, setCrawl] = useState(false);
  const [maxLinks, setMaxLinks] = useState(5);
  const [format, setFormat] = useState("completion");
  const [datasetName, setDatasetName] = useState("web-scraped-data");

  const [scraping, setScraping] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pages, setPages] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const urlList = urls.split("\n").map(u => u.trim()).filter(Boolean);
  const successPages = pages.filter(p => !p.error);
  const failedPages = pages.filter(p => p.error);

  async function handleScrape() {
    if (!urlList.length) return;
    setScraping(true);
    setPages([]);
    setResult(null);
    setError("");
    setSuccess("");
    try {
      let allPages = [];
      for (const url of urlList.slice(0, 5)) {
        const data = await api.scrapeUrl(url, crawl && urlList.length === 1, maxLinks);
        allPages = [...allPages, ...(data.pages || [])];
        setPages([...allPages]);
      }
    } catch (e) { setError(e.message); }
    finally { setScraping(false); }
  }

  async function handleSaveDataset() {
    if (!successPages.length) return;
    setSaving(true);
    setError("");
    try {
      const r = await api.scrapeToDataset(
        successPages.map(p => p.url),
        datasetName,
        format
      );
      setResult(r);
      setSuccess(`Dataset "${r.dataset_name}" saved with ${r.entries} training entries!`);
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-100">Web Scraper</h1>
          <p className="text-sm text-zinc-400 mt-1">Scrape websites → convert to training data → fine-tune your model</p>
        </div>
        <Link to="/finetune" className="btn-secondary !text-xs">Go Fine-tune →</Link>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>}
      {success && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm flex items-center gap-2">
          <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 flex-shrink-0"><path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" /></svg>
          {success}
          {result && <Link to="/finetune" className="underline ml-1">Fine-tune now →</Link>}
        </div>
      )}

      {/* How it works */}
      <div className="glass rounded-2xl p-5">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            { n: "1", t: "Paste URLs", d: "Enter any website URLs you want to train on" },
            { n: "2", t: "Scrape", d: "System fetches and cleans the page content" },
            { n: "3", t: "Save Dataset", d: "Converts content to your chosen training format" },
            { n: "4", t: "Fine-tune", d: "Train your model — it permanently knows this content" },
          ].map(s => (
            <div key={s.n} className="flex gap-2.5">
              <div className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 text-xs flex items-center justify-center flex-shrink-0 font-bold mt-0.5">{s.n}</div>
              <div>
                <p className="text-xs font-medium text-zinc-300">{s.t}</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">{s.d}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left — Input */}
        <div className="space-y-4">
          <div className="glass rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-200">URLs to Scrape</h2>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Enter URLs <span className="text-zinc-600">(one per line, max 5)</span></label>
              <textarea
                value={urls}
                onChange={e => setUrls(e.target.value)}
                rows={5}
                placeholder={"https://example.com/about\nhttps://docs.example.com\nhttps://blog.example.com"}
                className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 font-mono resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
              <p className="text-xs text-zinc-600 mt-1">{urlList.length} URL{urlList.length !== 1 ? "s" : ""} entered</p>
            </div>

            {/* Crawl option — only for single URL */}
            {urlList.length === 1 && (
              <div className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/[0.04]">
                <input
                  type="checkbox"
                  id="crawl"
                  checked={crawl}
                  onChange={e => setCrawl(e.target.checked)}
                  className="mt-0.5 accent-indigo-500"
                />
                <div>
                  <label htmlFor="crawl" className="text-sm font-medium text-zinc-300 cursor-pointer">Auto-discover links</label>
                  <p className="text-xs text-zinc-500 mt-0.5">Crawl the site and scrape multiple pages automatically</p>
                  {crawl && (
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-xs text-zinc-400">Max pages:</span>
                      <input type="number" value={maxLinks} onChange={e => setMaxLinks(parseInt(e.target.value) || 5)} min={1} max={20}
                        className="w-16 rounded-lg bg-white/[0.04] border border-white/[0.06] px-2 py-1 text-xs text-zinc-200" />
                    </div>
                  )}
                </div>
              </div>
            )}

            <button
              onClick={handleScrape}
              disabled={scraping || !urlList.length}
              className="w-full py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-40 transition-colors flex items-center justify-center gap-2"
            >
              {scraping ? (
                <><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>Scraping...</>
              ) : (
                <><svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z" clipRule="evenodd" /></svg>Scrape</>
              )}
            </button>
          </div>

          {/* Save to dataset */}
          {successPages.length > 0 && (
            <div className="glass rounded-2xl p-6 space-y-4 border border-emerald-500/20">
              <h2 className="text-sm font-semibold text-zinc-200">Save as Training Dataset</h2>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">Dataset Name</label>
                <input
                  value={datasetName}
                  onChange={e => setDatasetName(e.target.value)}
                  className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-2">Training Format</label>
                <div className="space-y-2">
                  {FORMATS.map(f => (
                    <label key={f.value} className="flex items-start gap-2.5 cursor-pointer p-2.5 rounded-lg hover:bg-white/[0.02] transition-colors">
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center mt-0.5 transition-all flex-shrink-0 ${format === f.value ? "border-indigo-500 bg-indigo-500" : "border-zinc-600"}`}
                        onClick={() => setFormat(f.value)}>
                        {format === f.value && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </div>
                      <div>
                        <p className="text-sm text-zinc-300">{f.label}</p>
                        <p className="text-xs text-zinc-500">{f.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <button
                onClick={handleSaveDataset}
                disabled={saving}
                className="w-full py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-500 disabled:opacity-40 transition-colors flex items-center justify-center gap-2"
              >
                {saving ? "Saving..." : (
                  <><svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path d="M10.75 2.75a.75.75 0 00-1.5 0v8.614L6.295 8.235a.75.75 0 10-1.09 1.03l4.25 4.5a.75.75 0 001.09 0l4.25-4.5a.75.75 0 00-1.09-1.03l-2.955 3.129V2.75z" /><path d="M3.5 12.75a.75.75 0 00-1.5 0v2.5A2.75 2.75 0 004.75 18h10.5A2.75 2.75 0 0018 15.25v-2.5a.75.75 0 00-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5z" /></svg>Save Dataset ({successPages.length} pages)</>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Right — Results */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-200">Scraped Pages</h2>
            {pages.length > 0 && (
              <div className="flex items-center gap-3 text-xs">
                <span className="text-emerald-400">{successPages.length} success</span>
                {failedPages.length > 0 && <span className="text-red-400">{failedPages.length} failed</span>}
              </div>
            )}
          </div>

          {scraping && pages.length === 0 && (
            <div className="glass rounded-2xl p-10 text-center">
              <div className="inline-block w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mb-3" />
              <p className="text-sm text-zinc-500">Fetching and cleaning content...</p>
            </div>
          )}

          {pages.length === 0 && !scraping && (
            <div className="glass rounded-2xl p-10 text-center text-zinc-500">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1} className="w-10 h-10 mx-auto mb-3 text-zinc-700">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
              </svg>
              <p className="text-sm">Enter URLs and click Scrape</p>
            </div>
          )}

          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {pages.map((page, i) => <PageCard key={i} page={page} />)}
          </div>
        </div>
      </div>

      {/* Use cases */}
      <div className="glass rounded-2xl p-6">
        <h2 className="text-sm font-semibold text-zinc-200 mb-4">What to Scrape</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { icon: "🏢", title: "Your Company", examples: "About page, product docs, FAQs, blog posts" },
            { icon: "📚", title: "Domain Knowledge", examples: "Wikipedia articles, documentation, research summaries" },
            { icon: "✍️", title: "Writing Style", examples: "Your own blog, articles you wrote, newsletters" },
          ].map(uc => (
            <div key={uc.title} className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.04]">
              <div className="text-xl mb-2">{uc.icon}</div>
              <p className="text-sm font-medium text-zinc-300">{uc.title}</p>
              <p className="text-xs text-zinc-500 mt-1">{uc.examples}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
