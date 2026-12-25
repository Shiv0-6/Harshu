import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

function timeAgo(ts) {
  const diff = (Date.now() / 1000) - ts;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function MessageBubble({ msg }) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[80%] rounded-xl px-3 py-2 text-xs ${
        isUser
          ? "bg-indigo-600/60 text-white"
          : "bg-white/[0.04] border border-white/[0.06] text-zinc-300"
      }`}>
        {msg.content?.slice(0, 300)}{msg.content?.length > 300 ? "..." : ""}
      </div>
    </div>
  );
}

function ConversationCard({ conv, onApprove, onDelete, onClick, selected }) {
  return (
    <div
      onClick={onClick}
      className={`rounded-xl border p-4 cursor-pointer transition-all ${
        selected
          ? "border-indigo-500/40 bg-indigo-500/[0.06]"
          : "border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm text-zinc-200 truncate">{conv.summary}</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[11px] text-zinc-500 font-mono">{conv.model}</span>
            <span className="text-zinc-700">·</span>
            <span className="text-[11px] text-zinc-600">{conv.message_count} msgs</span>
            <span className="text-zinc-700">·</span>
            <span className="text-[11px] text-zinc-600">{timeAgo(conv.created_at)}</span>
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0" onClick={e => e.stopPropagation()}>
          <button
            onClick={() => onApprove(conv.id, !conv.approved)}
            title={conv.approved ? "Remove from training" : "Approve for training"}
            className={`p-1.5 rounded-lg transition-colors ${
              conv.approved
                ? "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25"
                : "bg-white/[0.04] text-zinc-500 hover:text-emerald-400 hover:bg-emerald-500/10"
            }`}
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
              <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
            </svg>
          </button>
          <button
            onClick={() => onDelete(conv.id)}
            className="p-1.5 rounded-lg bg-white/[0.04] text-zinc-600 hover:text-red-400 hover:bg-red-500/10 transition-colors"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
              <path fillRule="evenodd" d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.519.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      </div>
      {conv.approved && (
        <div className="mt-2">
          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
            Approved for training
          </span>
        </div>
      )}
    </div>
  );
}

export default function Memory() {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedConv, setSelectedConv] = useState(null);
  const [convLoading, setConvLoading] = useState(false);
  const [filter, setFilter] = useState("all"); // all | approved
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState("alpaca");

  useEffect(() => { load(); }, [filter]);

  useEffect(() => {
    if (success) { const t = setTimeout(() => setSuccess(""), 3000); return () => clearTimeout(t); }
  }, [success]);

  async function load() {
    setLoading(true);
    try {
      const data = await api.listMemory(filter === "approved");
      setConversations(data.conversations || []);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  async function handleSearch(q) {
    setSearch(q);
    if (!q.trim()) { setSearchResults(null); return; }
    try {
      const data = await api.searchMemory(q, 20);
      setSearchResults(data.results || []);
    } catch {}
  }

  async function openConversation(id) {
    setSelectedId(id);
    setConvLoading(true);
    try {
      const data = await api.getMemoryConversation(id);
      setSelectedConv(data);
    } catch (e) { setError(e.message); }
    finally { setConvLoading(false); }
  }

  async function handleApprove(id, approved) {
    try {
      await api.approveMemory(id, approved);
      setConversations(prev => prev.map(c => c.id === id ? { ...c, approved } : c));
      if (selectedConv?.id === id) setSelectedConv(prev => ({ ...prev, approved }));
      setSuccess(approved ? "Marked for training" : "Removed from training");
    } catch (e) { setError(e.message); }
  }

  async function handleDelete(id) {
    if (!confirm("Delete this conversation from memory?")) return;
    try {
      await api.deleteMemory(id);
      setConversations(prev => prev.filter(c => c.id !== id));
      if (selectedId === id) { setSelectedId(null); setSelectedConv(null); }
      setSuccess("Deleted");
    } catch (e) { setError(e.message); }
  }

  async function handleExport() {
    setExporting(true);
    setError("");
    try {
      const result = await api.exportMemory(exportFormat, "memory-training-data");
      setSuccess(`Exported ${result.entries} entries to "${result.name}" — ready to fine-tune!`);
    } catch (e) { setError(e.message); }
    finally { setExporting(false); }
  }

  const displayList = searchResults !== null ? searchResults : conversations;
  const approvedCount = conversations.filter(c => c.approved).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-100">Conversation Memory</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Every chat is saved here. Approve the best ones → export → fine-tune your model.
          </p>
        </div>
        <Link to="/playground" className="btn-secondary !text-xs">
          Open Playground →
        </Link>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>}
      {success && <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">{success}</div>}

      {/* How it works */}
      <div className="glass rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4 text-purple-400">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
          </svg>
          <h2 className="text-sm font-semibold text-zinc-200">How Memory Works</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {[
            { step: "1", title: "Auto-saved", desc: "Every Playground conversation is saved here automatically" },
            { step: "2", title: "Context Injected", desc: "When you type, relevant past chats are found and sent to the model" },
            { step: "3", title: "Approve Best", desc: "Mark great conversations with ✓ to include in training data" },
            { step: "4", title: "Fine-tune", desc: "Export → creates a dataset → run fine-tune → model learns permanently" },
          ].map(item => (
            <div key={item.step} className="flex gap-2.5">
              <div className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-400 text-xs flex items-center justify-center flex-shrink-0 font-bold mt-0.5">{item.step}</div>
              <div>
                <p className="text-xs font-medium text-zinc-300">{item.title}</p>
                <p className="text-[11px] text-zinc-500 mt-0.5">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Export panel */}
      {approvedCount > 0 && (
        <div className="glass rounded-2xl p-5 border border-emerald-500/20">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-200">Ready to Train</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                <span className="text-emerald-400 font-medium">{approvedCount} conversation{approvedCount !== 1 ? "s" : ""}</span> approved for training
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={exportFormat}
                onChange={e => setExportFormat(e.target.value)}
                className="px-2.5 py-1.5 bg-white/[0.04] border border-white/[0.06] rounded-lg text-xs text-zinc-300"
              >
                <option value="alpaca">Alpaca format</option>
                <option value="chat">Chat format</option>
              </select>
              <button
                onClick={handleExport}
                disabled={exporting}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-500 disabled:opacity-50 transition-colors flex items-center gap-1.5"
              >
                {exporting ? "Exporting..." : (
                  <>
                    <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
                      <path d="M10.75 2.75a.75.75 0 00-1.5 0v8.614L6.295 8.235a.75.75 0 10-1.09 1.03l4.25 4.5a.75.75 0 001.09 0l4.25-4.5a.75.75 0 00-1.09-1.03l-2.955 3.129V2.75z" />
                      <path d="M3.5 12.75a.75.75 0 00-1.5 0v2.5A2.75 2.75 0 004.75 18h10.5A2.75 2.75 0 0018 15.25v-2.5a.75.75 0 00-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5z" />
                    </svg>
                    Export &amp; Create Dataset
                  </>
                )}
              </button>
              <Link to="/finetune" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-500 transition-colors">
                Go Fine-tune →
              </Link>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left — List */}
        <div className="space-y-3">
          {/* Search + filter */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2">
                <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z" clipRule="evenodd" />
              </svg>
              <input
                type="text"
                value={search}
                onChange={e => handleSearch(e.target.value)}
                placeholder="Search conversations..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.06] text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
            <div className="flex rounded-lg overflow-hidden border border-white/[0.06]">
              {["all", "approved"].map(f => (
                <button
                  key={f}
                  onClick={() => { setFilter(f); setSearchResults(null); setSearch(""); }}
                  className={`px-3 py-2 text-xs font-medium transition-colors ${filter === f ? "bg-indigo-500/15 text-indigo-400" : "bg-white/[0.02] text-zinc-500 hover:text-zinc-300"}`}
                >
                  {f === "all" ? "All" : "Approved"}
                </button>
              ))}
            </div>
          </div>

          {/* Stats */}
          <div className="flex items-center gap-4 text-xs text-zinc-500">
            <span>{conversations.length} total</span>
            <span>{approvedCount} approved</span>
            {searchResults !== null && <span className="text-indigo-400">{searchResults.length} results</span>}
          </div>

          {/* List */}
          {loading ? (
            <div className="space-y-2">
              {[0,1,2,3].map(i => <div key={i} className="h-16 rounded-xl bg-white/[0.03] animate-pulse" />)}
            </div>
          ) : displayList.length === 0 ? (
            <div className="p-10 text-center rounded-xl bg-white/[0.02] border border-white/[0.04]">
              <p className="text-sm text-zinc-500">
                {search ? "No matching conversations" : "No conversations yet — start chatting in the Playground"}
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {displayList.map(conv => (
                <ConversationCard
                  key={conv.id}
                  conv={conv}
                  selected={selectedId === conv.id}
                  onClick={() => openConversation(conv.id)}
                  onApprove={handleApprove}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right — Conversation Viewer */}
        <div className="glass rounded-2xl overflow-hidden flex flex-col min-h-[400px]">
          {!selectedId ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center text-zinc-500">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1} className="w-10 h-10 mb-3 text-zinc-700">
                <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
              </svg>
              <p className="text-sm">Select a conversation to view</p>
            </div>
          ) : convLoading ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : selectedConv ? (
            <>
              <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-zinc-200 truncate max-w-[260px]">{selectedConv.summary}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[11px] text-zinc-500 font-mono">{selectedConv.model}</span>
                    <span className="text-zinc-700">·</span>
                    <span className="text-[11px] text-zinc-600">{timeAgo(selectedConv.created_at)}</span>
                  </div>
                </div>
                <button
                  onClick={() => handleApprove(selectedConv.id, !selectedConv.approved)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                    selectedConv.approved
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/25"
                      : "bg-white/[0.04] text-zinc-400 border-white/[0.08] hover:border-emerald-500/25 hover:text-emerald-400"
                  }`}
                >
                  <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
                    <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                  </svg>
                  {selectedConv.approved ? "Approved" : "Approve for training"}
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {selectedConv.messages.map((msg, i) => (
                  <MessageBubble key={i} msg={msg} />
                ))}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
