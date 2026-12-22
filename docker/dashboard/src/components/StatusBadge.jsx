export default function StatusBadge({ status }) {
  const colors = {
    healthy: "bg-green-500/20 text-green-400 border-green-500/30",
    degraded: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    error: "bg-red-500/20 text-red-400 border-red-500/30",
    active: "bg-green-500/20 text-green-400 border-green-500/30",
    revoked: "bg-red-500/20 text-red-400 border-red-500/30",
  };

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${colors[status] || colors.error}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${status === "healthy" || status === "active" ? "bg-green-400" : status === "degraded" ? "bg-yellow-400" : "bg-red-400"}`} />
      {status}
    </span>
  );
}
