import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import StatusBadge from "../components/StatusBadge";

function StatCard({ label, value, sub, icon, gradient, delay = 0 }) {
  return (
    <div className="card gradient-border slide-up" style={{ animationDelay: `${delay}ms` }}>
      <div className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">{label}</p>
            <p className="text-2xl font-bold mt-2 text-zinc-100">{value}</p>
            {sub && <p className="text-xs text-zinc-500 mt-1.5">{sub}</p>}
          </div>
          <div className={`p-2.5 rounded-xl bg-gradient-to-br ${gradient} shadow-lg`}>
            {icon}
          </div>
        </div>
      </div>
    </div>
  );
}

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

export default function Dashboard() {
  const [status, setStatus] = useState(null);
  const [models, setModels] = useState(null);
  const [keys, setKeys] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const [s, m, k] = await Promise.all([api.status(), api.listModels(), api.listKeys()]);
        setStatus(s);
        setModels(m);
        setKeys(k);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <Spinner />;

  if (error) {
    return (
      <div className="card border-red-500/20 p-8">
        <div className="flex items-center gap-3 text-red-400">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-5 h-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <div>
            <p className="font-semibold">Connection failed</p>
            <p className="text-sm text-red-400/70 mt-0.5">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  const modelList = models?.models || [];
  const totalSize = modelList.reduce((sum, m) => sum + (m.size || 0), 0);
  const keyList = keys?.keys || [];
  const activeKeys = keyList.filter((k) => k.active).length;

  return (
    <div className="space-y-8 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-zinc-100">Dashboard</h2>
          <p className="text-sm text-zinc-500 mt-1">Your AI server at a glance</p>
        </div>
        <StatusBadge status={status?.status || "error"} />
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Server"
          value={status?.status === "healthy" ? "Online" : "Degraded"}
          sub={`Ollama: ${status?.ollama || "unknown"}`}
          gradient="from-emerald-500/80 to-teal-600/80 shadow-emerald-500/25"
          icon={<svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={1.5} className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M5.25 14.25h13.5m-13.5 0a3 3 0 01-3-3m3 3a3 3 0 100 6h13.5a3 3 0 100-6m-16.5-3a3 3 0 013-3h13.5a3 3 0 013 3m-19.5 0a4.5 4.5 0 01.9-2.7L5.737 5.1a3.375 3.375 0 012.7-1.35h7.126c1.062 0 2.062.5 2.7 1.35l2.587 3.45a4.5 4.5 0 01.9 2.7" /></svg>}
          delay={0}
        />
        <StatCard
          label="Models"
          value={modelList.length}
          sub={totalSize > 0 ? `${(totalSize / 1e9).toFixed(1)} GB on disk` : "No models yet"}
          gradient="from-indigo-500/80 to-blue-600/80 shadow-indigo-500/25"
          icon={<svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={1.5} className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" /></svg>}
          delay={50}
        />
        <StatCard
          label="API Keys"
          value={activeKeys}
          sub={`${keyList.length - activeKeys} revoked`}
          gradient="from-amber-500/80 to-orange-600/80 shadow-amber-500/25"
          icon={<svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={1.5} className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" /></svg>}
          delay={100}
        />
        <StatCard
          label="Engine"
          value="Ollama"
          sub={status?.ollama === "connected" ? "Running" : "Offline"}
          gradient="from-purple-500/80 to-fuchsia-600/80 shadow-purple-500/25"
          icon={<svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={1.5} className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 3v1.5M4.5 8.25H3m18 0h-1.5M4.5 12H3m18 0h-1.5m-15 3.75H3m18 0h-1.5M8.25 19.5V21M12 3v1.5m0 15V21m3.75-18v1.5m0 15V21m-9-1.5h10.5a2.25 2.25 0 002.25-2.25V6.75a2.25 2.25 0 00-2.25-2.25H6.75A2.25 2.25 0 004.5 6.75v10.5a2.25 2.25 0 002.25 2.25z" /></svg>}
          delay={150}
        />
      </div>

      {/* Models List */}
      {modelList.length > 0 ? (
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-zinc-200">Installed Models</h3>
              <p className="text-xs text-zinc-500 mt-0.5">{modelList.length} model{modelList.length !== 1 ? 's' : ''} ready</p>
            </div>
            <Link to="/models" className="btn-secondary !text-xs !px-3 !py-1.5">
              Manage →
            </Link>
          </div>
          <div className="divide-y divide-zinc-800/50">
            {modelList.slice(0, 5).map((m, i) => (
              <div key={m.name} className="flex items-center justify-between px-6 py-3.5 hover:bg-white/[0.02] transition-colors" style={{ animationDelay: `${i * 50}ms` }}>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/10 flex items-center justify-center">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4 text-indigo-400">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-zinc-200">{m.name}</p>
                    <p className="text-[11px] text-zinc-600 font-mono">{m.digest?.slice(0, 12)}</p>
                  </div>
                </div>
                <span className="text-xs text-zinc-500 font-medium tabular-nums">{(m.size / 1e9).toFixed(1)} GB</span>
              </div>
            ))}
          </div>
          {modelList.length > 5 && (
            <div className="px-6 py-3 border-t border-zinc-800/50 text-center">
              <Link to="/models" className="text-xs text-zinc-500 hover:text-indigo-400 transition-colors">
                View all {modelList.length} models
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="card p-10 text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/10 mb-4">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6 text-indigo-400">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
          </div>
          <h3 className="font-semibold text-zinc-200">No models installed</h3>
          <p className="text-sm text-zinc-500 mt-1 mb-5">Pull your first model to start chatting</p>
          <Link to="/models" className="btn-primary inline-flex">
            Browse Models
          </Link>
        </div>
      )}
    </div>
  );
}
