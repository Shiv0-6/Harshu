import { useState, useEffect, useCallback } from "react";
import { api } from "../api";

const POPULAR_MODELS = [
  { name: "llama3.2", desc: "Meta LLaMA 3.2 — fast, general-purpose", size: "~2 GB" },
  { name: "llama3.2:8b", desc: "Meta LLaMA 3.2 8B — more capable", size: "~4.7 GB" },
  { name: "mistral", desc: "Mistral 7B — fast and efficient", size: "~4.1 GB" },
  { name: "qwen2.5", desc: "Qwen 2.5 7B — strong multilingual", size: "~4.4 GB" },
  { name: "gemma2", desc: "Google Gemma 2 9B", size: "~5.4 GB" },
  { name: "codellama", desc: "Code LLaMA — optimized for code", size: "~3.8 GB" },
  { name: "mixtral", desc: "Mixtral 8x7B MoE — needs 26+ GB VRAM", size: "~26 GB" },
  { name: "llama3.1:70b", desc: "LLaMA 3.1 70B — needs 48+ GB VRAM", size: "~40 GB" },
];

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
    } catch {
      // handled by api client
    } finally {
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
    } catch {
      // handled by api client
    } finally {
      setDeleting(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Models</h2>
        <p className="text-gray-500 text-sm mt-1">Pull, manage, and remove LLMs</p>
      </div>

      {/* Pull model */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
        <h3 className="font-semibold mb-3">Pull a Model</h3>
        <div className="flex gap-3">
          <input
            type="text"
            value={pullName}
            onChange={(e) => setPullName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handlePull()}
            placeholder="Model name (e.g. llama3.2, mistral, codellama:34b)"
            className="flex-1 px-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={pulling}
          />
          <button
            onClick={() => handlePull()}
            disabled={pulling || !pullName.trim()}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:text-gray-500 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
          >
            {pulling ? "Pulling..." : "Pull Model"}
          </button>
        </div>

        {pullStatus && (
          <div className={`mt-3 px-4 py-3 rounded-lg text-sm ${
            pullStatus.type === "success" ? "bg-green-500/10 border border-green-500/30 text-green-400" :
            pullStatus.type === "error" ? "bg-red-500/10 border border-red-500/30 text-red-400" :
            "bg-blue-500/10 border border-blue-500/30 text-blue-400"
          }`}>
            {pullStatus.msg}
          </div>
        )}
      </div>

      {/* Popular models */}
      <div className="bg-gray-900 rounded-xl border border-gray-800">
        <div className="p-5 border-b border-gray-800">
          <h3 className="font-semibold">Popular Models</h3>
          <p className="text-xs text-gray-500 mt-1">Click to pull — full list at ollama.com/library</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-gray-800">
          {POPULAR_MODELS.map((m) => {
            const installed = models.some((inst) => inst.name.startsWith(m.name));
            return (
              <div key={m.name} className="bg-gray-900 p-4 flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm">
                    {m.name}
                    {installed && <span className="ml-2 text-xs text-green-400">installed</span>}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">{m.desc}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-600">{m.size}</span>
                  {!installed && (
                    <button
                      onClick={() => handlePull(m.name)}
                      disabled={pulling}
                      className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-md text-xs font-medium transition-colors"
                    >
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
      <div className="bg-gray-900 rounded-xl border border-gray-800">
        <div className="p-5 border-b border-gray-800">
          <h3 className="font-semibold">Installed Models ({models.length})</h3>
        </div>
        {models.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">
            No models installed yet. Pull one above to get started.
          </div>
        ) : (
          <div className="divide-y divide-gray-800">
            {models.map((m) => (
              <div key={m.name} className="flex items-center justify-between px-5 py-4">
                <div>
                  <p className="font-medium">{m.name}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-xs text-gray-500">{(m.size / 1e9).toFixed(1)} GB</span>
                    <span className="text-xs text-gray-600">•</span>
                    <span className="text-xs text-gray-500">{m.digest?.slice(0, 12)}</span>
                    {m.modified_at && (
                      <>
                        <span className="text-xs text-gray-600">•</span>
                        <span className="text-xs text-gray-500">
                          {new Date(m.modified_at).toLocaleDateString()}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(m.name)}
                  disabled={deleting === m.name}
                  className="px-3 py-1.5 text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/30 rounded-md text-xs font-medium transition-colors"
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
