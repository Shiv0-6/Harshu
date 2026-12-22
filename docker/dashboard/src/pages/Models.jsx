import { useState, useEffect, useCallback } from "react";
import { api } from "../api";

const POPULAR = [
  { name: "llama3.2", desc: "Meta LLaMA 3.2 — fast general-purpose", size: "~2 GB", color: "from-blue-500/20 to-cyan-500/20 border-blue-500/10" },
  { name: "llama3.2:8b", desc: "Meta LLaMA 3.2 8B — more capable", size: "~4.7 GB", color: "from-blue-500/20 to-indigo-500/20 border-blue-500/10" },
  { name: "mistral", desc: "Mistral 7B — fast and efficient", size: "~4.1 GB", color: "from-orange-500/20 to-amber-500/20 border-orange-500/10" },
  { name: "qwen2.5", desc: "Qwen 2.5 7B — strong multilingual", size: "~4.4 GB", color: "from-purple-500/20 to-pink-500/20 border-purple-500/10" },
  { name: "gemma2", desc: "Google Gemma 2 9B", size: "~5.4 GB", color: "from-emerald-500/20 to-teal-500/20 border-emerald-500/10" },
  { name: "codellama", desc: "Code LLaMA — optimized for code", size: "~3.8 GB", color: "from-cyan-500/20 to-blue-500/20 border-cyan-500/10" },
  { name: "mixtral", desc: "Mixtral 8x7B MoE — 26+ GB VRAM", size: "~26 GB", color: "from-red-500/20 to-orange-500/20 border-red-500/10" },
  { name: "llama3.1:70b", desc: "LLaMA 3.1 70B — 48+ GB VRAM", size: "~40 GB", color: "from-violet-500/20 to-purple-500/20 border-violet-500/10" },
];

function Spinner() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="relative">
        <div className="w-10 h-10 rounded-full border-2 border-zinc-800" />
        <div className="absolute inset-0 w-10 h-10 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
      </div>
    </div>
  );
}

export default function Models() {
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pullName, setPullName] = useState("");
  const [pulling, setPulling] = useState(false);
  const [pullStatus, setPullStatus] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const loadModels = useCallback(async () => {
    try {
      const data = await api.listModels();
      setModels(data.models || []);
    } catch { /* handled */ } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadModels(); }, [loadModels]);

  async function handlePull(name) {
    const modelName = name || pullName.trim();
    if (!modelName) return;
    setPulling(true);
    setPullStatus({ type: "info", msg: `Pulling ${modelName}... This may take a few minutes.` });
    try {
      await api.pullModel(modelName);
      setPullStatus({ type: "success", msg: `${modelName} pulled successfully!` });
      setPullName("");
      await loadModels();
    } catch (e) {
      setPullStatus({ type: "error", msg: e.message });
    } finally {
      setPulling(false);
    }
  }

  async function handleDelete(name) {
    if (!confirm(`Delete ${name}? This removes the model files from disk.`)) return;
    setDeleting(name);
    try {
      await api.deleteModel(name);
      await loadModels();
    } catch { /* handled */ } finally {
      setDeleting(null);
    }
  }

  if (loading) return <Spinner />;

  return (
    <div className="space-y-8 fade-in">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-zinc-100">Models</h2>
        <p className="text-sm text-zinc-500 mt-1">Pull, manage, and remove LLMs on your server</p>
      </div>

      {/* Pull model */}
      <div className="card p-6">
        <div className="flex items-center gap-2 mb-4">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4 text-indigo-400">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
          </svg>
          <h3 className="font-semibold text-zinc-200 text-sm">Pull a Model</h3>
        </div>
        <div className="flex gap-3">
          <input
            type="text"
            value={pullName}
            onChange={(e) => setPullName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handlePull()}
            placeholder="e.g. llama3.2, mistral, codellama:34b"
            className="input-field"
            disabled={pulling}
          />
          <button onClick={() => handlePull()} disabled={pulling || !pullName.trim()} className="btn-primary whitespace-nowrap">
            {pulling ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                Pulling...
              </span>
            ) : "Pull Model"}
          </button>
        </div>
        {pullStatus && (
          <div className={`mt-4 flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm ${
            pullStatus.type === "success" ? "bg-emerald-500/[0.08] border border-emerald-500/20 text-emerald-400" :
            pullStatus.type === "error" ? "bg-red-500/[0.08] border border-red-500/20 text-red-400" :
            "bg-indigo-500/[0.08] border border-indigo-500/20 text-indigo-400"
          }`}>
            {pullStatus.type === "success" ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4 flex-shrink-0"><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>
            ) : pullStatus.type === "error" ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4 flex-shrink-0"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            ) : (
              <svg className="animate-spin h-4 w-4 flex-shrink-0" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
            )}
            {pullStatus.msg}
          </div>
        )}
      </div>

      {/* Popular models */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-semibold text-zinc-200">Popular Models</h3>
            <p className="text-xs text-zinc-500 mt-0.5">One-click pull from Ollama registry</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {POPULAR.map((m, i) => {
            const installed = models.some((inst) => inst.name.startsWith(m.name));
            return (
              <div
                key={m.name}
                className="card p-4 flex items-center justify-between hover:bg-white/[0.02] transition-all duration-200 slide-up"
                style={{ animationDelay: `${i * 30}ms` }}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${m.color} border flex items-center justify-center flex-shrink-0`}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-5 h-5 text-zinc-300">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
                    </svg>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-zinc-200">{m.name}</p>
                      {installed && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Installed
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-0.5">{m.desc}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0 ml-3">
                  <span className="text-[11px] text-zinc-600 font-mono">{m.size}</span>
                  {!installed && (
                    <button onClick={() => handlePull(m.name)} disabled={pulling} className="btn-secondary !text-xs !px-3 !py-1.5">
                      Pull
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Installed models */}
      <div className="card">
        <div className="card-header">
          <h3 className="font-semibold text-zinc-200">Installed ({models.length})</h3>
        </div>
        {models.length === 0 ? (
          <div className="p-10 text-center text-zinc-500 text-sm">
            No models installed yet — pull one above
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/50">
            {models.map((m) => (
              <div key={m.name} className="flex items-center justify-between px-6 py-4 hover:bg-white/[0.02] transition-colors group">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-zinc-800/50 flex items-center justify-center">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4 text-indigo-400">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-zinc-200">{m.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[11px] text-zinc-600 font-mono">{m.digest?.slice(0, 12)}</span>
                      <span className="text-zinc-800">·</span>
                      <span className="text-[11px] text-zinc-500">{(m.size / 1e9).toFixed(1)} GB</span>
                      {m.modified_at && (
                        <>
                          <span className="text-zinc-800">·</span>
                          <span className="text-[11px] text-zinc-500">{new Date(m.modified_at).toLocaleDateString()}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(m.name)}
                  disabled={deleting === m.name}
                  className="btn-danger opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  {deleting === m.name ? "Deleting..." : "Delete"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
