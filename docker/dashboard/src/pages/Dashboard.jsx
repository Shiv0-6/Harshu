import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import StatusBadge from "../components/StatusBadge";

function StatCard({ label, value, sub, icon, color }) {
  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-500">{label}</p>
          <p className="text-2xl font-bold mt-1">{value}</p>
          {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
        </div>
        <div className={`p-2.5 rounded-lg ${color}`}>
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d={icon} />
          </svg>
        </div>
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
        const [s, m, k] = await Promise.all([
          api.status(),
          api.listModels(),
          api.listKeys(),
        ]);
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6 text-red-400">
        <p className="font-medium">Failed to connect</p>
        <p className="text-sm mt-1">{error}</p>
      </div>
    );
  }

  const modelList = models?.models || [];
  const totalSize = modelList.reduce((sum, m) => sum + (m.size || 0), 0);
  const keyList = keys?.keys || [];
  const activeKeys = keyList.filter((k) => k.active).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Dashboard</h2>
          <p className="text-gray-500 text-sm mt-1">Server overview</p>
        </div>
        <StatusBadge status={status?.status || "error"} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Server Status"
          value={status?.status === "healthy" ? "Online" : "Degraded"}
          sub={`Ollama: ${status?.ollama || "unknown"}`}
          icon="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2"
          color="bg-green-500/10 text-green-400"
        />
        <StatCard
          label="Models Installed"
          value={modelList.length}
          sub={totalSize > 0 ? `${(totalSize / 1e9).toFixed(1)} GB total` : "No models yet"}
          icon="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"
          color="bg-purple-500/10 text-purple-400"
        />
        <StatCard
          label="API Keys"
          value={activeKeys}
          sub={`${keyList.length} total (${keyList.length - activeKeys} revoked)`}
          icon="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
          color="bg-yellow-500/10 text-yellow-400"
        />
        <StatCard
          label="Ollama"
          value={status?.ollama === "connected" ? "Connected" : "Error"}
          sub="Model serving engine"
          icon="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2z"
          color="bg-blue-500/10 text-blue-400"
        />
      </div>

      {modelList.length > 0 && (
        <div className="bg-gray-900 rounded-xl border border-gray-800">
          <div className="flex items-center justify-between p-5 border-b border-gray-800">
            <h3 className="font-semibold">Installed Models</h3>
            <Link to="/models" className="text-sm text-blue-400 hover:text-blue-300 transition-colors">
              Manage models →
            </Link>
          </div>
          <div className="divide-y divide-gray-800">
            {modelList.slice(0, 5).map((m) => (
              <div key={m.name} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="font-medium text-sm">{m.name}</p>
                  <p className="text-xs text-gray-500">{m.digest?.slice(0, 12)}...</p>
                </div>
                <span className="text-sm text-gray-400">
                  {(m.size / 1e9).toFixed(1)} GB
                </span>
              </div>
            ))}
            {modelList.length > 5 && (
              <div className="px-5 py-3 text-center">
                <Link to="/models" className="text-sm text-gray-500 hover:text-gray-300 transition-colors">
                  +{modelList.length - 5} more
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {modelList.length === 0 && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-8 text-center">
          <div className="text-4xl mb-3">🚀</div>
          <h3 className="font-semibold text-lg">No models installed yet</h3>
          <p className="text-gray-500 text-sm mt-1 mb-4">Pull your first model to get started</p>
          <Link
            to="/models"
            className="inline-flex px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium transition-colors"
          >
            Go to Models
          </Link>
        </div>
      )}
    </div>
  );
}
