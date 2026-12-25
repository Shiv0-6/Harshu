import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

const POPULAR = [
  { name: "llama3.2", desc: "Meta LLaMA 3.2 — fast general-purpose", size: "~2 GB", icon: "\u{1F999}", accent: "from-blue-500 to-cyan-500" },
  { name: "llama3.2:8b", desc: "Meta LLaMA 3.2 8B — more capable", size: "~4.7 GB", icon: "\u{1F999}", accent: "from-blue-600 to-indigo-500" },
  { name: "mistral", desc: "Mistral 7B — fast and efficient", size: "~4.1 GB", icon: "\u{1F300}", accent: "from-orange-500 to-amber-500" },
  { name: "qwen2.5", desc: "Qwen 2.5 7B — strong multilingual", size: "~4.4 GB", icon: "\u{1F52E}", accent: "from-purple-500 to-pink-500" },
  { name: "gemma2", desc: "Google Gemma 2 9B", size: "~5.4 GB", icon: "\u{1F48E}", accent: "from-emerald-500 to-teal-500" },
  { name: "codellama", desc: "Code LLaMA — optimized for code", size: "~3.8 GB", icon: "\u{1F468}\u{200D}\u{1F4BB}", accent: "from-cyan-500 to-blue-500" },
  { name: "mixtral", desc: "Mixtral 8x7B MoE — 26+ GB VRAM", size: "~26 GB", icon: "\u{1F9EC}", accent: "from-red-500 to-orange-500" },
  { name: "llama3.1:70b", desc: "LLaMA 3.1 70B — 48+ GB VRAM", size: "~40 GB", icon: "\u{1F3D4}\u{FE0F}", accent: "from-violet-500 to-purple-500" },
];

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1e6) return (bytes / 1024).toFixed(1) + " KB";
  if (bytes < 1e9) return (bytes / 1e6).toFixed(1) + " MB";
  return (bytes / 1e9).toFixed(2) + " GB";
}

function ShimmerRow() {
  return (
    <div className="px-6 py-4 flex items-center gap-3">
      <div className="w-9 h-9 rounded-xl bg-white/[0.04] animate-shimmer" />
      <div className="space-y-2 flex-1">
        <div className="h-3 w-32 rounded bg-white/[0.04] animate-shimmer" />
        <div className="h-2.5 w-20 rounded bg-white/[0.03] animate-shimmer" />
      </div>
    </div>
  );
}

function ProgressBar({ progress }) {
  if (!progress) return null;
  const pct = progress.progress || 0;
  const isComplete = progress.status === "complete";

  return (
    <div className="mt-4 space-y-2 scale-in">
      <div className="flex items-center justify-between">
        <span className="text-xs text-zinc-400 flex items-center gap-2">
          {!isComplete && (
            <svg className="animate-spin h-3.5 w-3.5 text-indigo-400" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          )}
          {progress.status === "downloading" ? "Downloading layers..." : progress.status === "verifying" ? "Verifying..." : progress.status}
        </span>
        <span className="text-xs font-mono text-indigo-400 tabular-nums">{pct}%</span>
      </div>
      <div className="h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500 ease-out relative overflow-hidden"
          style={{
            width: `${pct}%`,
            background: isComplete
              ? "linear-gradient(90deg, #10b981, #06b6d4)"
              : "linear-gradient(90deg, #6366f1, #a855f7)",
            boxShadow: isComplete ? "0 0 12px rgba(16,185,129,0.3)" : "0 0 12px rgba(99,102,241,0.3)",
          }}
        >
          {!isComplete && <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />}
        </div>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-zinc-500 tabular-nums">{progress.downloaded} / {progress.total}</span>
        {progress.speed && <span className="text-[11px] text-zinc-500 tabular-nums">{progress.speed}</span>}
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
  const [pullProgress, setPullProgress] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const loadModels = useCallback(async () => {
    try { const data = await api.listModels(); setModels(data.models || []); }
    catch { /* handled */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadModels(); }, [loadModels]);

  async function handlePull(name) {
    const modelName = name || pullName.trim();
    if (!modelName) return;
    setPulling(true);
    setPullStatus(null);
    setPullProgress({ progress: 0, status: "Starting...", downloaded: "0 B", total: "Calculating...", speed: "" });

    try {
      const result = await api.pullModel(modelName);
      const taskId = result.task_id;

      if (taskId) {
        await new Promise((resolve, reject) => {
          const poll = setInterval(async () => {
            try {
              const p = await api.pullProgress(taskId);
              setPullProgress(p);
              if (p.status === "complete") { clearInterval(poll); resolve(); }
              else if (p.status === "error") { clearInterval(poll); reject(new Error(p.error || "Pull failed")); }
            } catch (e) { clearInterval(poll); reject(e); }
          }, 500);
        });
      }

      setPullProgress(null);
      setPullStatus({ type: "success", msg: `${modelName} ready!` });
      setPullName("");
      await loadModels();
      setTimeout(() => setPullStatus(null), 3000);
    } catch (e) {
      setPullProgress(null);
      setPullStatus({ type: "error", msg: e.message });
    } finally { setPulling(false); }
  }

  async function handleDelete(name) {
    if (!confirm(`Delete ${name}?`)) return;
    setDeleting(name);
    try { await api.deleteModel(name); await loadModels(); }
    catch { /* handled */ }
    finally { setDeleting(null); }
  }

  return (
    <div className="space-y-8 fade-in">
      <div>
        <h2 className="text-2xl font-bold text-zinc-100 tracking-tight">Models</h2>
        <p className="text-sm text-zinc-500 mt-1">Pull, manage, and remove LLMs</p>
      </div>

      {/* Pull input */}
      <div className="card gradient-border p-6">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-1.5 rounded-lg bg-indigo-500/10">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4 text-indigo-400">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
            </svg>
          </div>
          <h3 className="font-semibold text-zinc-200 text-sm">Pull a Model</h3>
        </div>
        <div className="flex gap-3">
          <input
            type="text" value={pullName}
            onChange={(e) => setPullName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handlePull()}
            placeholder="e.g. llama3.2, mistral, codellama:34b"
            className="input-field" disabled={pulling}
          />
          <button onClick={() => handlePull()} disabled={pulling || !pullName.trim()} className="btn-primary whitespace-nowrap">
            {pulling ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                Pulling...
              </span>
            ) : "Pull"}
          </button>
        </div>

        {/* Progress Bar */}
        {pulling && <ProgressBar progress={pullProgress} />}

        {/* Status Message */}
        {pullStatus && !pulling && (
          <div className={`mt-4 flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm scale-in ${
            pullStatus.type === "success" ? "bg-emerald-500/[0.08] border border-emerald-500/20 text-emerald-400" :
            pullStatus.type === "error" ? "bg-red-500/[0.08] border border-red-500/20 text-red-400" :
            "bg-indigo-500/[0.08] border border-indigo-500/20 text-indigo-400"
          }`}>
            {pullStatus.type === "success" && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4 flex-shrink-0"><path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" /></svg>}
            {pullStatus.type === "error" && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4 flex-shrink-0"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>}
            {pullStatus.msg}
          </div>
        )}
      </div>

      {/* Popular models grid */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-zinc-200 text-sm">Popular Models</h3>
          <span className="text-[11px] text-zinc-600">Click to pull</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {POPULAR.map((m, i) => {
            const installed = models.some((inst) => inst.name.startsWith(m.name));
            return (
              <div key={m.name} className="card-interactive p-4 slide-up" style={{ animationDelay: `${i * 30}ms` }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${m.accent} flex items-center justify-center text-lg shadow-lg opacity-90`}
                         style={{ boxShadow: `0 4px 15px -3px rgba(0,0,0,0.3)` }}>
                      {m.icon}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-zinc-200">{m.name}</p>
                        {installed && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            Ready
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
              </div>
            );
          })}
        </div>
      </div>

      {/* Installed */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h3 className="font-semibold text-zinc-200 text-sm">Installed ({models.length})</h3>
          {models.length > 0 && (
            <span className="text-[11px] text-zinc-500">
              {(models.reduce((s, m) => s + (m.size || 0), 0) / 1e9).toFixed(1)} GB total
            </span>
          )}
        </div>
        {loading ? (
          <div>{[0,1,2].map(i => <ShimmerRow key={i} />)}</div>
        ) : models.length === 0 ? (
          <div className="p-10 text-center text-zinc-600 text-sm">No models installed yet</div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {models.map((m) => (
              <div key={m.name} className="flex items-center justify-between px-6 py-4 hover:bg-white/[0.02] transition-all group">
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-white/[0.06] flex items-center justify-center">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4 text-indigo-400">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-zinc-200">{m.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] text-zinc-600 font-mono">{m.digest?.slice(0, 12)}</span>
                      <span className="text-zinc-800">&middot;</span>
                      <span className="text-[11px] text-zinc-500">{(m.size / 1e9).toFixed(1)} GB</span>
                      {m.modified_at && (<><span className="text-zinc-800">&middot;</span><span className="text-[11px] text-zinc-500">{new Date(m.modified_at).toLocaleDateString()}</span></>)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all">
                  <Link to="/inspector" className="px-2.5 py-1.5 rounded-lg bg-cyan-500/10 text-cyan-400 text-xs font-medium hover:bg-cyan-500/20 transition-colors">
                    Inspect
                  </Link>
                  <Link to="/finetune" className="px-2.5 py-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 text-xs font-medium hover:bg-indigo-500/20 transition-colors">
                    Fine-tune
                  </Link>
                  <button onClick={() => handleDelete(m.name)} disabled={deleting === m.name}
                    className="btn-danger">
                    {deleting === m.name ? "..." : "Delete"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
