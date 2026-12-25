import { useState, useEffect } from "react";
import { api } from "../api";

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1e6) return (bytes / 1024).toFixed(1) + " KB";
  if (bytes < 1e9) return (bytes / 1e6).toFixed(1) + " MB";
  return (bytes / 1e9).toFixed(2) + " GB";
}

function InfoCard({ label, value, sub }) {
  return (
    <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
      <p className="text-xs text-zinc-500 mb-1">{label}</p>
      <p className="text-lg font-semibold text-zinc-100">{value}</p>
      {sub && <p className="text-xs text-zinc-500 mt-0.5">{sub}</p>}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="glass rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-white/[0.06]">
        <h2 className="text-sm font-semibold text-zinc-200">{title}</h2>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

function KeyValue({ data }) {
  if (!data || Object.keys(data).length === 0) return <p className="text-sm text-zinc-500">No data available</p>;
  return (
    <div className="space-y-1.5">
      {Object.entries(data).map(([k, v]) => (
        <div key={k} className="flex items-start gap-3 py-1.5 border-b border-white/[0.03] last:border-0">
          <span className="text-xs font-mono text-zinc-500 min-w-[220px] shrink-0 break-all">{k}</span>
          <span className="text-xs font-mono text-zinc-300 break-all">
            {typeof v === "object" ? JSON.stringify(v) : String(v)}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function ModelInspector() {
  const [models, setModels] = useState([]);
  const [selected, setSelected] = useState(null);
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [infoLoading, setInfoLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.listModels()
      .then((data) => setModels(data.models || []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function inspect(modelName) {
    setSelected(modelName);
    setInfoLoading(true);
    setError("");
    try {
      const data = await api.modelInfo(modelName);
      setInfo(data);
    } catch (e) {
      setError(e.message);
      setInfo(null);
    } finally {
      setInfoLoading(false);
    }
  }

  const details = info?.details || {};
  const modelInfo = info?.model_info || {};
  const arch = modelInfo["general.architecture"] || details.family || "unknown";
  const paramSize = details.parameter_size || "N/A";
  const quantLevel = details.quantization_level || "N/A";
  const contextLen = modelInfo[`${arch}.context_length`] || modelInfo["llama.context_length"] || "N/A";
  const embedLen = modelInfo[`${arch}.embedding_length`] || modelInfo["llama.embedding_length"] || "N/A";
  const blockCount = modelInfo[`${arch}.block_count`] || modelInfo["llama.block_count"] || "N/A";
  const headCount = modelInfo[`${arch}.attention.head_count`] || modelInfo["llama.attention.head_count"] || "N/A";
  const paramCount = modelInfo["general.parameter_count"];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-100">Model Inspector</h1>
        <p className="text-sm text-zinc-400 mt-1">View detailed architecture, parameters, and capabilities of any model</p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>
      )}

      {/* Model Selector */}
      <div className="glass rounded-2xl p-6">
        <label className="block text-sm font-medium text-zinc-300 mb-3">Select a model to inspect</label>
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-zinc-500">
            <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            Loading models...
          </div>
        ) : models.length === 0 ? (
          <p className="text-sm text-zinc-500">No models available. Pull a model first from the Models page.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {models.map((m) => (
              <button
                key={m.name}
                onClick={() => inspect(m.name)}
                className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 border ${
                  selected === m.name
                    ? "bg-indigo-500/[0.15] text-indigo-400 border-indigo-500/30"
                    : "bg-white/[0.03] text-zinc-400 border-white/[0.06] hover:bg-white/[0.06] hover:text-zinc-200"
                }`}
              >
                <span className="font-mono">{m.name}</span>
                <span className="ml-2 text-xs text-zinc-600">{formatBytes(m.size)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {infoLoading && (
        <div className="glass rounded-2xl p-12 text-center">
          <div className="inline-block w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-zinc-400 mt-3">Loading model details...</p>
        </div>
      )}

      {info && !infoLoading && (
        <>
          {/* Overview Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <InfoCard label="Architecture" value={arch} sub={details.format || "gguf"} />
            <InfoCard label="Parameters" value={paramSize} sub={paramCount ? `${(paramCount / 1e9).toFixed(2)}B exact` : undefined} />
            <InfoCard label="Quantization" value={quantLevel} />
            <InfoCard label="Context Length" value={contextLen.toLocaleString?.()} sub="tokens" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <InfoCard label="Embedding Size" value={embedLen} />
            <InfoCard label="Layers" value={blockCount} />
            <InfoCard label="Attention Heads" value={headCount} />
            <InfoCard label="Family" value={(details.families || [details.family]).filter(Boolean).join(", ") || "N/A"} />
          </div>

          {/* Model Template */}
          {info.template && (
            <Section title="Chat Template">
              <pre className="text-xs font-mono text-zinc-400 whitespace-pre-wrap bg-black/20 p-4 rounded-xl max-h-48 overflow-auto">{info.template}</pre>
            </Section>
          )}

          {/* Parameters */}
          {info.parameters && (
            <Section title="Model Parameters">
              <pre className="text-xs font-mono text-zinc-400 whitespace-pre-wrap bg-black/20 p-4 rounded-xl max-h-48 overflow-auto">{info.parameters}</pre>
            </Section>
          )}

          {/* Capabilities */}
          <Section title="What This Model Can Do">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.04]">
                <h3 className="text-sm font-medium text-emerald-400 mb-2">Strengths</h3>
                <ul className="text-xs text-zinc-400 space-y-1">
                  {arch === "llama" && (
                    <>
                      <li>General instruction following</li>
                      <li>Multilingual support</li>
                      <li>Code generation</li>
                      <li>Reasoning & analysis</li>
                    </>
                  )}
                  {arch === "mistral" && (
                    <>
                      <li>Strong reasoning abilities</li>
                      <li>Efficient inference</li>
                      <li>Code & math tasks</li>
                      <li>Sliding window attention</li>
                    </>
                  )}
                  {!["llama", "mistral"].includes(arch) && (
                    <>
                      <li>General text generation</li>
                      <li>Instruction following</li>
                      <li>Conversational AI</li>
                    </>
                  )}
                </ul>
              </div>
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.04]">
                <h3 className="text-sm font-medium text-amber-400 mb-2">Limitations</h3>
                <ul className="text-xs text-zinc-400 space-y-1">
                  <li>Knowledge cutoff date applies</li>
                  <li>May hallucinate facts</li>
                  <li>No real-time internet access</li>
                  {quantLevel !== "f16" && quantLevel !== "N/A" && (
                    <li>Quantized — slightly reduced accuracy vs full precision</li>
                  )}
                </ul>
              </div>
            </div>
          </Section>

          {/* Full Technical Info */}
          <Section title="Full Technical Details">
            <KeyValue data={modelInfo} />
          </Section>

          {/* Modelfile */}
          {info.modelfile && (
            <Section title="Modelfile">
              <pre className="text-xs font-mono text-zinc-400 whitespace-pre-wrap bg-black/20 p-4 rounded-xl max-h-64 overflow-auto">{info.modelfile}</pre>
            </Section>
          )}
        </>
      )}

      {!selected && !loading && models.length > 0 && (
        <div className="glass rounded-2xl p-12 text-center text-zinc-500">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1} className="w-12 h-12 mx-auto mb-3 text-zinc-600">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <p className="text-sm">Select a model above to inspect its details</p>
        </div>
      )}
    </div>
  );
}
