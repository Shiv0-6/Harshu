import { useState, useEffect, useCallback } from "react";
import { api } from "../api";

export default function ApiKeys() {
  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newKeyName, setNewKeyName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createdKey, setCreatedKey] = useState(null);
  const [copied, setCopied] = useState(false);

  const loadKeys = useCallback(async () => {
    try { const data = await api.listKeys(); setKeys(data.keys || []); }
    catch { /* handled */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadKeys(); }, [loadKeys]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    setCreating(true);
    try {
      const data = await api.createKey(newKeyName.trim());
      setCreatedKey(data.api_key);
      setNewKeyName("");
      await loadKeys();
    } catch { /* handled */ }
    finally { setCreating(false); }
  }

  async function handleRevoke(keyPrefix) {
    if (!confirm(`Revoke key ${keyPrefix}?`)) return;
    try { await api.revokeKey(keyPrefix); await loadKeys(); }
    catch { /* handled */ }
  }

  function copyKey() {
    navigator.clipboard.writeText(createdKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return (
      <div className="space-y-8">
        <div>
          <div className="h-7 w-24 rounded bg-white/[0.04] animate-shimmer" />
          <div className="h-4 w-48 rounded bg-white/[0.03] animate-shimmer mt-2" />
        </div>
        <div className="card p-6">
          <div className="h-10 rounded-xl bg-white/[0.03] animate-shimmer" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 fade-in">
      <div>
        <h2 className="text-2xl font-bold text-zinc-100 tracking-tight">API Keys</h2>
        <p className="text-sm text-zinc-500 mt-1">Create and manage keys for programmatic access</p>
      </div>

      {/* Created key toast */}
      {createdKey && (
        <div className="card border-emerald-500/20 p-5 scale-in" style={{ background: 'rgba(16,185,129,0.04)' }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="p-1 rounded-full bg-emerald-500/20">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-3 h-3 text-emerald-400">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            </div>
            <p className="text-sm font-semibold text-emerald-400">Key created — copy it now</p>
          </div>
          <div className="flex items-center gap-3">
            <code className="flex-1 px-4 py-3 bg-zinc-950 rounded-xl text-sm font-mono text-emerald-300 overflow-x-auto border border-emerald-500/10">
              {createdKey}
            </code>
            <button onClick={copyKey}
              className={`btn-primary whitespace-nowrap transition-all !text-sm ${copied ? '!from-emerald-500 !to-emerald-600' : ''}`}
              style={copied ? { background: 'linear-gradient(135deg, #10b981, #059669)' } : {}}>
              {copied ? (
                <span className="flex items-center gap-1.5">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
                  Copied!
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9.75a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" /></svg>
                  Copy
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Create key */}
      <div className="card gradient-border p-6">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-1.5 rounded-lg bg-amber-500/10">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4 text-amber-400">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
          </div>
          <h3 className="font-semibold text-zinc-200 text-sm">Create New Key</h3>
        </div>
        <form onSubmit={handleCreate} className="flex gap-3">
          <input type="text" value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            placeholder="Name this key (e.g. my-python-app, postman)"
            className="input-field" disabled={creating} />
          <button type="submit" disabled={creating || !newKeyName.trim()} className="btn-primary whitespace-nowrap">
            {creating ? "Creating..." : "Create Key"}
          </button>
        </form>
      </div>

      {/* Keys table */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-zinc-200 text-sm">Your Keys</h3>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              {keys.length} key{keys.length !== 1 ? 's' : ''} &middot; Master key from .env always works
            </p>
          </div>
          {keys.length > 0 && (
            <span className="text-[11px] text-zinc-500 tabular-nums">
              {keys.filter(k => k.active).length} active
            </span>
          )}
        </div>
        {keys.length === 0 ? (
          <div className="p-12 text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/10 mb-4">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-5 h-5 text-amber-400">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
              </svg>
            </div>
            <p className="text-sm text-zinc-400">No keys created yet</p>
            <p className="text-xs text-zinc-600 mt-1">Create one above for programmatic access</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {keys.map((k, i) => (
              <div key={i} className="flex items-center justify-between px-6 py-4 hover:bg-white/[0.015] transition-all group">
                <div className="flex items-center gap-3.5">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    k.active
                      ? "bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-amber-500/10"
                      : "bg-white/[0.02] border border-white/[0.06]"
                  }`}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}
                      className={`w-4 h-4 ${k.active ? 'text-amber-400' : 'text-zinc-600'}`}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
                    </svg>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-zinc-200">{k.name}</p>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                        k.active
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                          : "bg-red-500/10 text-red-400 border border-red-500/20"
                      }`}>
                        {k.active ? "Active" : "Revoked"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <code className="text-[10px] text-zinc-600 font-mono">{k.key_prefix}</code>
                      <span className="text-zinc-800">·</span>
                      <span className="text-[11px] text-zinc-500">{new Date(k.created).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
                {k.active && (
                  <button onClick={() => handleRevoke(k.key_prefix.replace("...", ""))}
                    className="btn-danger opacity-0 group-hover:opacity-100 transition-all">
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Code snippet */}
      <div className="card p-6">
        <h3 className="text-sm font-semibold text-zinc-200 mb-4">Quick Start</h3>
        <div className="relative">
          <pre className="px-5 py-4 bg-zinc-950 rounded-xl text-[13px] font-mono text-zinc-400 overflow-x-auto leading-relaxed border border-white/[0.04]">
<span className="text-indigo-400">curl</span> <span className="text-zinc-500">https://YOUR_SERVER</span>/api/v1/chat/completions \{"\n"}{"  "}<span className="text-amber-400">-H</span> <span className="text-emerald-400">"Authorization: Bearer YOUR_API_KEY"</span> \{"\n"}{"  "}<span className="text-amber-400">-H</span> <span className="text-emerald-400">"Content-Type: application/json"</span> \{"\n"}{"  "}<span className="text-amber-400">-d</span> <span className="text-emerald-400">'{`{"model":"llama3.2","messages":[{"role":"user","content":"Hello!"}]}`}'</span>
          </pre>
        </div>
      </div>
    </div>
  );
}
