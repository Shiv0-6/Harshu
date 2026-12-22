const STYLES = {
  healthy: { dot: "bg-emerald-400", ring: "bg-emerald-400/20", text: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
  connected: { dot: "bg-emerald-400", ring: "bg-emerald-400/20", text: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
  active: { dot: "bg-emerald-400", ring: "bg-emerald-400/20", text: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
  degraded: { dot: "bg-amber-400", ring: "bg-amber-400/20", text: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20" },
  error: { dot: "bg-red-400", ring: "bg-red-400/20", text: "text-red-400", bg: "bg-red-500/10 border-red-500/20" },
  revoked: { dot: "bg-red-400", ring: "bg-red-400/20", text: "text-red-400", bg: "bg-red-500/10 border-red-500/20" },
};

export default function StatusBadge({ status, size = "sm" }) {
  const s = STYLES[status] || STYLES.error;
  const isLive = status === "healthy" || status === "connected" || status === "active";

  return (
    <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border ${s.bg} ${s.text}`}>
      <span className="relative flex h-2 w-2">
        {isLive && <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${s.ring}`} />}
        <span className={`relative inline-flex rounded-full h-2 w-2 ${s.dot}`} />
      </span>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}
