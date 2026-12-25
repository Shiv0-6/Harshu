import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import StatusBadge from "../components/StatusBadge";

function useAnimatedCount(target, duration = 800) {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    if (target === 0) { setCount(0); return; }
    let start = 0;
    const startTime = performance.now();
    function tick(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(eased * target));
      if (progress < 1) ref.current = requestAnimationFrame(tick);
    }
    ref.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(ref.current);
  }, [target, duration]);
  return count;
}

function ShimmerCard() {
  return (
    <div className="card p-5">
      <div className="space-y-3">
        <div className="h-3 w-16 rounded bg-white/[0.04] animate-shimmer" />
        <div className="h-7 w-12 rounded bg-white/[0.06] animate-shimmer" />
        <div className="h-3 w-24 rounded bg-white/[0.03] animate-shimmer" />
      </div>
    </div>
  );
}

function StatCard({ label, value, displayValue, sub, icon, gradient, shadowColor, delay = 0 }) {
  return (
    <div className="card-elevated slide-up" style={{ animationDelay: `${delay}ms` }}>
      <div className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-label">{label}</p>
            <p className="text-[28px] font-bold mt-2 text-zinc-100 tabular-nums tracking-tight">
              {displayValue ?? value}
            </p>
            {sub && <p className="text-[11px] text-zinc-500 mt-1">{sub}</p>}
          </div>
          <div className={`p-3 rounded-2xl bg-gradient-to-br ${gradient}`}
               style={{ boxShadow: `0 4px 20px -4px ${shadowColor}` }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={1.5} className="w-5 h-5">{icon}</svg>
          </div>
        </div>
      </div>
      {/* Bottom accent line */}
      <div className={`h-[2px] bg-gradient-to-r ${gradient} opacity-40`} />
    </div>
  );
}

export default function Dashboard() {
  const [status, setStatus] = useState(null);
  const [models, setModels] = useState(null);
  const [keys, setKeys] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [datasets, setDatasets] = useState(null);
  const [finetuneJobs, setFinetuneJobs] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const [s, m, k, ds, ft] = await Promise.all([
          api.status(), api.listModels(), api.listKeys(),
          api.listDatasets().catch(() => ({ datasets: [] })),
          api.listFinetuneJobs().catch(() => ({ jobs: [] })),
        ]);
        setStatus(s);
        setModels(m);
        setKeys(k);
        setDatasets(ds);
        setFinetuneJobs(ft);
      } catch (e) { setError(e.message); }
      finally { setLoading(false); }
    }
    load();
  }, []);

  const modelList = models?.models || [];
  const totalSize = modelList.reduce((sum, m) => sum + (m.size || 0), 0);
  const keyList = keys?.keys || [];
  const activeKeys = keyList.filter((k) => k.active).length;
  const datasetList = datasets?.datasets || [];
  const jobList = finetuneJobs?.jobs || [];
  const activeJobs = jobList.filter(j => !["complete", "error", "stopped"].includes(j.status));

  const animModels = useAnimatedCount(modelList.length);
  const animKeys = useAnimatedCount(activeKeys);
  const animSize = useAnimatedCount(Math.round(totalSize / 1e8));

  if (loading) {
    return (
      <div className="space-y-8">
        <div>
          <div className="h-7 w-32 rounded bg-white/[0.04] animate-shimmer" />
          <div className="h-4 w-48 rounded bg-white/[0.03] animate-shimmer mt-2" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0,1,2,3].map(i => <ShimmerCard key={i} />)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card border-red-500/20 p-8 fade-in">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-red-500/10">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6 text-red-400">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
          </div>
          <div>
            <p className="font-semibold text-zinc-200">Connection Failed</p>
            <p className="text-sm text-zinc-500 mt-0.5">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-zinc-100 tracking-tight">Dashboard</h2>
          <p className="text-sm text-zinc-500 mt-1">Your AI server at a glance</p>
        </div>
        <StatusBadge status={status?.status || "error"} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Server"
          value={status?.status === "healthy" ? "Online" : "Offline"}
          sub={`Ollama ${status?.ollama || "unknown"}`}
          gradient="from-emerald-500 to-teal-600" shadowColor="rgba(16,185,129,0.25)"
          icon={<path strokeLinecap="round" strokeLinejoin="round" d="M5.25 14.25h13.5m-13.5 0a3 3 0 01-3-3m3 3a3 3 0 100 6h13.5a3 3 0 100-6m-16.5-3a3 3 0 013-3h13.5a3 3 0 013 3m-19.5 0a4.5 4.5 0 01.9-2.7L5.737 5.1a3.375 3.375 0 012.7-1.35h7.126c1.062 0 2.062.5 2.7 1.35l2.587 3.45a4.5 4.5 0 01.9 2.7" />}
          delay={0}
        />
        <StatCard
          label="Models" displayValue={animModels}
          sub={totalSize > 0 ? `${(animSize / 10).toFixed(1)} GB on disk` : "No models yet"}
          gradient="from-indigo-500 to-blue-600" shadowColor="rgba(99,102,241,0.25)"
          icon={<path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />}
          delay={80}
        />
        <StatCard
          label="API Keys" displayValue={animKeys}
          sub={`${keyList.length} total`}
          gradient="from-amber-500 to-orange-600" shadowColor="rgba(245,158,11,0.25)"
          icon={<path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />}
          delay={160}
        />
        <StatCard
          label="Engine" value="Ollama"
          sub={status?.ollama === "connected" ? "Running" : "Disconnected"}
          gradient="from-purple-500 to-fuchsia-600" shadowColor="rgba(168,85,247,0.25)"
          icon={<path strokeLinecap="round" strokeLinejoin="round" d="M8.25 3v1.5M4.5 8.25H3m18 0h-1.5M4.5 12H3m18 0h-1.5m-15 3.75H3m18 0h-1.5M8.25 19.5V21M12 3v1.5m0 15V21m3.75-18v1.5m0 15V21m-9-1.5h10.5a2.25 2.25 0 002.25-2.25V6.75a2.25 2.25 0 00-2.25-2.25H6.75A2.25 2.25 0 004.5 6.75v10.5a2.25 2.25 0 002.25 2.25z" />}
          delay={240}
        />
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { to: "/models", label: "Pull Model", sub: "Ollama registry", color: "indigo", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" /> },
          { to: "/playground", label: "Playground", sub: "Chat with models", color: "purple", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" /> },
          { to: "/inspector", label: "Inspector", sub: "Model details", color: "cyan", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" /> },
          { to: "/datasets", label: "Datasets", sub: `${datasetList.length} available`, color: "amber", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375" /> },
          { to: "/finetune", label: "Fine-Tune", sub: activeJobs.length > 0 ? `${activeJobs.length} active` : "Train models", color: "rose", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3" /> },
          { to: "/keys", label: "API Keys", sub: `${activeKeys} active`, color: "emerald", icon: <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" /> },
        ].map((item, i) => (
          <Link key={item.to} to={item.to} className="card-interactive p-4 group slide-up" style={{ animationDelay: `${80 + i * 30}ms` }}>
            <div className={`p-2 rounded-xl bg-${item.color}-500/10 border border-${item.color}-500/10 group-hover:border-${item.color}-500/20 transition-colors w-fit mb-2.5`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={`w-4.5 h-4.5 text-${item.color}-400`}>{item.icon}</svg>
            </div>
            <p className="text-sm font-semibold text-zinc-200">{item.label}</p>
            <p className="text-[11px] text-zinc-500 mt-0.5">{item.sub}</p>
          </Link>
        ))}
      </div>

      {/* Active Training Jobs */}
      {activeJobs.length > 0 && (
        <div className="card slide-up" style={{ animationDelay: '150ms' }}>
          <div className="card-header flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400/75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-indigo-400" />
              </span>
              <h3 className="font-semibold text-zinc-200 text-sm">Active Training</h3>
            </div>
            <Link to="/finetune" className="btn-ghost">View all &rarr;</Link>
          </div>
          <div className="divide-y divide-white/[0.04]">
            {activeJobs.slice(0, 3).map((job) => (
              <div key={job.job_id} className="px-6 py-3.5 flex items-center justify-between">
                <div>
                  <p className="text-sm font-mono text-zinc-300">{job.job_id}</p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">{job.base_model}</p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                  job.status === "training" ? "bg-indigo-500/20 text-indigo-400" :
                  job.status === "queued" ? "bg-yellow-500/20 text-yellow-400" :
                  "bg-blue-500/20 text-blue-400"
                }`}>{job.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Models Table */}
      {modelList.length > 0 ? (
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-zinc-200 text-sm">Installed Models</h3>
              <p className="text-[11px] text-zinc-500 mt-0.5">{modelList.length} model{modelList.length !== 1 ? 's' : ''} ready to use</p>
            </div>
            <Link to="/models" className="btn-ghost">
              View all →
            </Link>
          </div>
          <div className="divide-y divide-white/[0.04]">
            {modelList.slice(0, 5).map((m, i) => (
              <div key={m.name} className="flex items-center justify-between px-6 py-3.5 hover:bg-white/[0.02] transition-colors slide-up" style={{ animationDelay: `${i * 40}ms` }}>
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-white/[0.06] flex items-center justify-center">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4 text-indigo-400">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-zinc-200">{m.name}</p>
                    <p className="text-[10px] text-zinc-600 font-mono mt-0.5">{m.digest?.slice(0, 12)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-xs text-zinc-500 font-medium tabular-nums">{(m.size / 1e9).toFixed(1)} GB</span>
                  <div className="w-1 h-1 rounded-full bg-emerald-400" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="card gradient-border p-12 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/10 mb-5 animate-float">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-7 h-7 text-indigo-400">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-zinc-200">No models installed</h3>
          <p className="text-sm text-zinc-500 mt-1.5 mb-6">Pull your first model to start chatting with AI</p>
          <Link to="/models" className="btn-primary inline-flex items-center gap-2">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
            </svg>
            Browse Models
          </Link>
        </div>
      )}
    </div>
  );
}
