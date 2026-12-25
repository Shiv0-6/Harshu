import { useState, useEffect, useRef } from "react";
import { api } from "../api";

function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function CircularGauge({ value, max = 100, label, unit = "%", gradientId, colorStart, colorEnd, size = 130 }) {
  const strokeWidth = 8;
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const percentage = Math.min(value / max, 1);
  const offset = circumference * (1 - percentage);
  const center = size / 2;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={colorStart} />
            <stop offset="100%" stopColor={colorEnd} />
          </linearGradient>
        </defs>
        <circle cx={center} cy={center} r={radius}
          fill="none" strokeWidth={strokeWidth}
          className="stroke-white/[0.06] [data-theme=light]_&:stroke-black/[0.06]" />
        <circle cx={center} cy={center} r={radius}
          fill="none" stroke={`url(#${gradientId})`} strokeWidth={strokeWidth}
          strokeDasharray={circumference} strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-1000 ease-out"
          style={{ filter: `drop-shadow(0 0 6px ${colorStart}40)` }} />
      </svg>
      <div className="absolute text-center">
        <p className="text-xl font-bold text-zinc-100 tabular-nums leading-none">
          {Math.round(value)}<span className="text-xs text-zinc-400 ml-0.5">{unit}</span>
        </p>
        <p className="text-[10px] text-zinc-500 mt-1">{label}</p>
      </div>
    </div>
  );
}

function UsageBar({ label, used, total, unit = "GB", colorStart, colorEnd, icon }) {
  const percentage = total > 0 ? (used / total) * 100 : 0;
  return (
    <div className="card-elevated p-5 slide-up">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-white/[0.04]">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-4 h-4 text-zinc-400">{icon}</svg>
          </div>
          <span className="text-sm font-medium text-zinc-200">{label}</span>
        </div>
        <span className="text-sm font-mono text-zinc-400 tabular-nums">
          {used.toFixed(1)} / {total} {unit}
        </span>
      </div>
      <div className="h-3 rounded-full bg-white/[0.06] overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-1000 ease-out relative overflow-hidden"
          style={{
            width: `${percentage}%`,
            background: `linear-gradient(90deg, ${colorStart}, ${colorEnd})`,
            boxShadow: `0 0 12px ${colorStart}30`,
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
        </div>
      </div>
      <div className="flex items-center justify-between mt-2">
        <span className="text-[11px] text-zinc-500">{percentage.toFixed(1)}% used</span>
        <span className="text-[11px] text-zinc-500">{(total - used).toFixed(1)} {unit} free</span>
      </div>
    </div>
  );
}

function InfoCard({ label, value, sub, icon, gradient, shadowColor, delay = 0 }) {
  return (
    <div className="card-elevated slide-up" style={{ animationDelay: `${delay}ms` }}>
      <div className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-label">{label}</p>
            <p className="text-lg font-bold mt-1.5 text-zinc-100 tabular-nums tracking-tight">{value}</p>
            {sub && <p className="text-[11px] text-zinc-500 mt-0.5">{sub}</p>}
          </div>
          <div className={`p-2.5 rounded-xl bg-gradient-to-br ${gradient}`}
               style={{ boxShadow: `0 4px 15px -4px ${shadowColor}` }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={1.5} className="w-4 h-4">{icon}</svg>
          </div>
        </div>
      </div>
    </div>
  );
}

function ShimmerGauge() {
  return (
    <div className="card-elevated p-6 flex items-center justify-center">
      <div className="w-[130px] h-[130px] rounded-full bg-white/[0.04] animate-shimmer" />
    </div>
  );
}

const MAX_HISTORY = 20;

function Sparkline({ data, colorStart, colorEnd, max = 100, height = 40 }) {
  if (!data || data.length < 2) return null;
  const w = 200;
  const h = height;
  const pad = 2;
  const pts = data.map((v, i) => {
    const x = pad + (i / (data.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v / max) * (h - pad * 2));
    return `${x},${y}`;
  });
  const id = `spark-${colorStart.replace("#", "")}`;
  return (
    <svg width={w} height={h} className="overflow-visible">
      <defs>
        <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={colorStart} stopOpacity={0.6} />
          <stop offset="100%" stopColor={colorEnd} stopOpacity={0.6} />
        </linearGradient>
      </defs>
      <polyline
        points={pts.join(" ")}
        fill="none"
        stroke={`url(#${id})`}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={pts[pts.length - 1].split(",")[0]}
        cy={pts[pts.length - 1].split(",")[1]}
        r={2.5}
        fill={colorEnd}
        className="drop-shadow-sm"
      />
    </svg>
  );
}

export default function SystemMonitor() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [history, setHistory] = useState({ gpu: [], cpu: [], temp: [] });
  const intervalRef = useRef(null);

  async function fetchStats() {
    try {
      const data = await api.systemStats();
      setStats(data);
      setLastUpdate(new Date());
      setHistory(prev => ({
        gpu: [...prev.gpu.slice(-(MAX_HISTORY - 1)), data.gpu?.utilization ?? 0],
        cpu: [...prev.cpu.slice(-(MAX_HISTORY - 1)), data.cpu?.utilization ?? 0],
        temp: [...prev.temp.slice(-(MAX_HISTORY - 1)), data.gpu?.temperature ?? 0],
      }));
    } catch { /* handled */ }
    finally { setLoading(false); }
  }

  useEffect(() => {
    fetchStats();
    intervalRef.current = setInterval(fetchStats, 5000);
    return () => clearInterval(intervalRef.current);
  }, []);

  if (loading) {
    return (
      <div className="space-y-8">
        <div>
          <div className="h-7 w-40 rounded bg-white/[0.04] animate-shimmer" />
          <div className="h-4 w-56 rounded bg-white/[0.03] animate-shimmer mt-2" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0,1,2,3].map(i => <ShimmerGauge key={i} />)}
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="card border-red-500/20 p-8 fade-in">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-red-500/10">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6 text-red-400">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
          </div>
          <div>
            <p className="font-semibold text-zinc-200">Cannot fetch system stats</p>
            <p className="text-sm text-zinc-500 mt-0.5">Make sure the server is running</p>
          </div>
        </div>
      </div>
    );
  }

  const gpu = stats.gpu || {};
  const cpu = stats.cpu || {};
  const mem = stats.memory || {};
  const disk = stats.disk || {};

  const tempColor = gpu.temperature > 80 ? ["#ef4444", "#f97316"] : gpu.temperature > 65 ? ["#f59e0b", "#ef4444"] : ["#10b981", "#06b6d4"];

  return (
    <div className="space-y-8 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-zinc-100 tracking-tight">System Monitor</h2>
          <p className="text-sm text-zinc-500 mt-1">Real-time server performance metrics</p>
        </div>
        <div className="flex items-center gap-3">
          {lastUpdate && (
            <span className="text-[11px] text-zinc-600 tabular-nums">
              Updated {lastUpdate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          )}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400/75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
            </span>
            <span className="text-xs font-medium text-emerald-400">Live</span>
          </div>
        </div>
      </div>

      {/* Circular Gauges */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-elevated p-6 flex flex-col items-center gap-3">
          <CircularGauge
            value={gpu.utilization || 0} max={100} label="GPU" unit="%"
            gradientId="gpu-gauge" colorStart="#6366f1" colorEnd="#a855f7"
          />
          <Sparkline data={history.gpu} colorStart="#6366f1" colorEnd="#a855f7" />
        </div>
        <div className="card-elevated p-6 flex flex-col items-center gap-3">
          <CircularGauge
            value={cpu.utilization || 0} max={100} label="CPU" unit="%"
            gradientId="cpu-gauge" colorStart="#10b981" colorEnd="#06b6d4"
          />
          <Sparkline data={history.cpu} colorStart="#10b981" colorEnd="#06b6d4" />
        </div>
        <div className="card-elevated p-6 flex flex-col items-center gap-3">
          <CircularGauge
            value={mem.total > 0 ? (mem.used / mem.total) * 100 : 0} max={100} label="Memory" unit="%"
            gradientId="mem-gauge" colorStart="#f59e0b" colorEnd="#ef4444"
          />
          <div className="text-xs text-zinc-500 font-mono tabular-nums">{mem.used?.toFixed(1)} / {mem.total} GB</div>
        </div>
        <div className="card-elevated p-6 flex flex-col items-center gap-3">
          <CircularGauge
            value={gpu.temperature || 0} max={100} label="GPU Temp" unit="°C"
            gradientId="temp-gauge" colorStart={tempColor[0]} colorEnd={tempColor[1]}
          />
          <Sparkline data={history.temp} colorStart={tempColor[0]} colorEnd={tempColor[1]} max={100} />
        </div>
      </div>

      {/* Usage Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <UsageBar
          label="GPU Memory" used={gpu.memory_used || 0} total={gpu.memory_total || 24}
          colorStart="#6366f1" colorEnd="#a855f7"
          icon={<path strokeLinecap="round" strokeLinejoin="round" d="M8.25 3v1.5M4.5 8.25H3m18 0h-1.5M4.5 12H3m18 0h-1.5m-15 3.75H3m18 0h-1.5M8.25 19.5V21M12 3v1.5m0 15V21m3.75-18v1.5m0 15V21m-9-1.5h10.5a2.25 2.25 0 002.25-2.25V6.75a2.25 2.25 0 00-2.25-2.25H6.75A2.25 2.25 0 004.5 6.75v10.5a2.25 2.25 0 002.25 2.25z" />}
        />
        <UsageBar
          label="Disk Storage" used={disk.used || 0} total={disk.total || 200}
          colorStart="#f59e0b" colorEnd="#ef4444"
          icon={<path strokeLinecap="round" strokeLinejoin="round" d="M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 0v3.75m-16.5-3.75v3.75m16.5 0v3.75C20.25 16.153 16.556 18 12 18s-8.25-1.847-8.25-4.125v-3.75m16.5 0c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125" />}
        />
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <InfoCard
          label="Uptime" value={formatUptime(stats.uptime || 0)}
          sub="Since last restart"
          gradient="from-emerald-500 to-teal-600" shadowColor="rgba(16,185,129,0.25)"
          icon={<path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />}
          delay={0}
        />
        <InfoCard
          label="Requests" value={(stats.requests_today || 0).toLocaleString()}
          sub="Today"
          gradient="from-indigo-500 to-blue-600" shadowColor="rgba(99,102,241,0.25)"
          icon={<path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />}
          delay={80}
        />
        <InfoCard
          label="Power" value={`${gpu.power_draw || 0}W`}
          sub={`/ ${gpu.power_limit || 150}W limit`}
          gradient="from-amber-500 to-orange-600" shadowColor="rgba(245,158,11,0.25)"
          icon={<path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />}
          delay={160}
        />
        <InfoCard
          label="GPU" value={gpu.name || "N/A"}
          sub={`${cpu.cores || 0} CPU cores`}
          gradient="from-purple-500 to-fuchsia-600" shadowColor="rgba(168,85,247,0.25)"
          icon={<path strokeLinecap="round" strokeLinejoin="round" d="M8.25 3v1.5M4.5 8.25H3m18 0h-1.5M4.5 12H3m18 0h-1.5m-15 3.75H3m18 0h-1.5M8.25 19.5V21M12 3v1.5m0 15V21m3.75-18v1.5m0 15V21m-9-1.5h10.5a2.25 2.25 0 002.25-2.25V6.75a2.25 2.25 0 00-2.25-2.25H6.75A2.25 2.25 0 004.5 6.75v10.5a2.25 2.25 0 002.25 2.25z" />}
          delay={240}
        />
      </div>
    </div>
  );
}
