import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

const BASE_MODELS = [
  { value: "unsloth/llama-3-8b-bnb-4bit", label: "LLaMA 3 8B (4-bit)" },
  { value: "unsloth/mistral-7b-v0.3-bnb-4bit", label: "Mistral 7B v0.3 (4-bit)" },
  { value: "unsloth/Phi-3.5-mini-instruct", label: "Phi 3.5 Mini" },
  { value: "unsloth/gemma-2-2b-bnb-4bit", label: "Gemma 2 2B (4-bit)" },
  { value: "unsloth/Qwen2.5-7B-bnb-4bit", label: "Qwen 2.5 7B (4-bit)" },
];

const DATASET_FORMATS = [
  { value: "alpaca", label: "Alpaca (instruction/input/output)" },
  { value: "chat", label: "Chat (conversations array)" },
  { value: "completion", label: "Completion (raw text)" },
];

const QUANTIZATIONS = [
  { value: "q4_k_m", label: "Q4_K_M (recommended, balanced)" },
  { value: "q5_k_m", label: "Q5_K_M (better quality, larger)" },
  { value: "q8_0", label: "Q8_0 (best quality, largest)" },
  { value: "f16", label: "F16 (full precision, very large)" },
];

function StatusBadge({ status }) {
  const colors = {
    queued: "bg-yellow-500/20 text-yellow-400",
    loading_model: "bg-blue-500/20 text-blue-400",
    loading_dataset: "bg-blue-500/20 text-blue-400",
    training: "bg-indigo-500/20 text-indigo-400",
    saving: "bg-purple-500/20 text-purple-400",
    exporting: "bg-purple-500/20 text-purple-400",
    registering: "bg-teal-500/20 text-teal-400",
    complete: "bg-emerald-500/20 text-emerald-400",
    error: "bg-red-500/20 text-red-400",
    stopped: "bg-zinc-500/20 text-zinc-400",
  };
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${colors[status] || colors.queued}`}>
      {status}
    </span>
  );
}

function TrainingProgress({ status }) {
  if (!status || status.status !== "training") return null;
  const pct = status.total_steps > 0 ? Math.round((status.current_step / status.total_steps) * 100) : 0;

  return (
    <div className="mt-3 space-y-2">
      <div className="flex justify-between text-xs text-zinc-400">
        <span>Step {status.current_step || 0} / {status.total_steps || "?"}</span>
        <span>Epoch {status.epoch || 0}</span>
        {status.loss > 0 && <span>Loss: {status.loss}</span>}
      </div>
      <div className="h-2 bg-white/[0.06] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${pct}%`,
            background: "linear-gradient(90deg, #6366f1, #8b5cf6, #a78bfa)",
          }}
        />
      </div>
      <p className="text-xs text-zinc-500">{status.message}</p>
    </div>
  );
}

export default function FineTune() {
  const [jobs, setJobs] = useState([]);
  const [activeJob, setActiveJob] = useState(null);
  const [activeStatus, setActiveStatus] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [datasets, setDatasets] = useState([]);

  const [form, setForm] = useState({
    base_model: BASE_MODELS[0].value,
    dataset_path: "",
    dataset_format: "alpaca",
    output_model_name: "my-custom-model",
    epochs: 3,
    batch_size: 2,
    learning_rate: 0.0002,
    lora_r: 16,
    lora_alpha: 16,
    quantization: "q4_k_m",
  });

  useEffect(() => {
    loadJobs();
    api.listDatasets().then(d => setDatasets(d.datasets || [])).catch(() => {});
    const interval = setInterval(loadJobs, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!activeJob) return;
    const interval = setInterval(async () => {
      try {
        const s = await api.finetuneStatus(activeJob);
        setActiveStatus(s);
        if (s.status === "complete" || s.status === "error" || s.status === "stopped") {
          clearInterval(interval);
          loadJobs();
        }
      } catch {}
    }, 3000);
    return () => clearInterval(interval);
  }, [activeJob]);

  async function loadJobs() {
    try {
      const data = await api.listFinetuneJobs();
      setJobs(data.jobs || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const result = await api.startFinetune(form);
      setActiveJob(result.job_id);
      setShowForm(false);
      loadJobs();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStop(jobId) {
    try {
      await api.stopFinetune(jobId);
      if (activeJob === jobId) setActiveJob(null);
      loadJobs();
    } catch (err) {
      setError(err.message);
    }
  }

  function updateForm(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-100">Fine-Tuning</h1>
          <p className="text-sm text-zinc-400 mt-1">Train custom models with your own data using QLoRA</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 transition-colors"
        >
          {showForm ? "Cancel" : "+ New Training Job"}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>
      )}

      {/* New Job Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="glass rounded-2xl p-6 space-y-5">
          <h2 className="text-lg font-semibold text-zinc-100">Configure Training Job</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Base Model */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">Base Model</label>
              <select
                value={form.base_model}
                onChange={(e) => updateForm("base_model", e.target.value)}
                className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200"
              >
                {BASE_MODELS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>

            {/* Dataset Format */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">Dataset Format</label>
              <select
                value={form.dataset_format}
                onChange={(e) => updateForm("dataset_format", e.target.value)}
                className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200"
              >
                {DATASET_FORMATS.map((f) => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </select>
            </div>

            {/* Dataset Selector */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-zinc-300">Dataset</label>
                <Link to="/datasets" className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors">Manage Datasets &rarr;</Link>
              </div>
              {datasets.length > 0 ? (
                <select
                  value={form.dataset_path}
                  onChange={(e) => {
                    updateForm("dataset_path", e.target.value);
                    const ds = datasets.find(d => d.path === e.target.value);
                    if (ds?.format && ds.format !== "unknown") updateForm("dataset_format", ds.format);
                  }}
                  className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200"
                  required
                >
                  <option value="">Select a dataset...</option>
                  {datasets.map((ds) => (
                    <option key={ds.name} value={ds.path}>{ds.name} ({ds.entries || 0} entries, {ds.format})</option>
                  ))}
                </select>
              ) : (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                  <span className="text-sm text-zinc-500">No datasets yet</span>
                  <Link to="/datasets" className="text-xs text-indigo-400 hover:text-indigo-300">Create one</Link>
                </div>
              )}
            </div>

            {/* Output Model Name */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">Output Model Name</label>
              <input
                type="text"
                value={form.output_model_name}
                onChange={(e) => updateForm("output_model_name", e.target.value)}
                placeholder="my-custom-model"
                className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-500"
                required
              />
            </div>

            {/* Quantization */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">Export Quantization</label>
              <select
                value={form.quantization}
                onChange={(e) => updateForm("quantization", e.target.value)}
                className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200"
              >
                {QUANTIZATIONS.map((q) => (
                  <option key={q.value} value={q.value}>{q.label}</option>
                ))}
              </select>
            </div>

            {/* Epochs */}
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">Epochs</label>
              <input
                type="number"
                value={form.epochs}
                onChange={(e) => updateForm("epochs", parseInt(e.target.value) || 1)}
                min={1}
                max={50}
                className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200"
              />
            </div>
          </div>

          {/* Advanced Settings */}
          <details className="group">
            <summary className="cursor-pointer text-sm text-zinc-400 hover:text-zinc-300 transition-colors">
              Advanced Settings
            </summary>
            <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">LoRA Rank (r)</label>
                <input type="number" value={form.lora_r} onChange={(e) => updateForm("lora_r", parseInt(e.target.value) || 8)} min={4} max={128} className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-1.5 text-sm text-zinc-200" />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">LoRA Alpha</label>
                <input type="number" value={form.lora_alpha} onChange={(e) => updateForm("lora_alpha", parseInt(e.target.value) || 8)} min={4} max={128} className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-1.5 text-sm text-zinc-200" />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Batch Size</label>
                <input type="number" value={form.batch_size} onChange={(e) => updateForm("batch_size", parseInt(e.target.value) || 1)} min={1} max={16} className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-1.5 text-sm text-zinc-200" />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Learning Rate</label>
                <input type="number" value={form.learning_rate} onChange={(e) => updateForm("learning_rate", parseFloat(e.target.value) || 0.0002)} step={0.00001} className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-1.5 text-sm text-zinc-200" />
              </div>
            </div>
          </details>

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-50 transition-colors"
          >
            {submitting ? "Starting..." : "\u{1F680} Start Training"}
          </button>
        </form>
      )}

      {/* Active Job Progress */}
      {activeJob && activeStatus && (
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse" />
              <h3 className="text-sm font-medium text-zinc-200">Active: {activeJob}</h3>
              <StatusBadge status={activeStatus.status} />
            </div>
            {activeStatus.status !== "complete" && activeStatus.status !== "error" && (
              <button
                onClick={() => handleStop(activeJob)}
                className="px-3 py-1 rounded-lg bg-red-500/10 text-red-400 text-xs hover:bg-red-500/20 transition-colors"
              >
                Stop
              </button>
            )}
          </div>
          <TrainingProgress status={activeStatus} />
        </div>
      )}

      {/* Jobs List */}
      <div className="glass rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.06]">
          <h2 className="text-sm font-semibold text-zinc-200">Training Jobs</h2>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <div className="inline-block w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : jobs.length === 0 ? (
          <div className="p-12 text-center text-zinc-500">
            <p className="text-3xl mb-2">{"\u{1F9EA}"}</p>
            <p className="text-sm">No training jobs yet</p>
            <p className="text-xs text-zinc-600 mt-1">Click "+ New Training Job" to get started</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {jobs.map((job) => (
              <div key={job.job_id} className="px-6 py-4 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-mono text-zinc-300">{job.job_id}</span>
                    <StatusBadge status={job.status} />
                  </div>
                  <p className="text-xs text-zinc-500">
                    {job.base_model} {job.message && `\u2014 ${job.message}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {(job.status === "training" || job.status === "queued" || job.status === "loading_model" || job.status === "loading_dataset") && (
                    <>
                      <button
                        onClick={() => { setActiveJob(job.job_id); api.finetuneStatus(job.job_id).then(setActiveStatus); }}
                        className="px-2.5 py-1 rounded-md bg-indigo-500/10 text-indigo-400 text-xs hover:bg-indigo-500/20 transition-colors"
                      >
                        Watch
                      </button>
                      <button
                        onClick={() => handleStop(job.job_id)}
                        className="px-2.5 py-1 rounded-md bg-red-500/10 text-red-400 text-xs hover:bg-red-500/20 transition-colors"
                      >
                        Stop
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* How-To Guide */}
      <div className="glass rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-semibold text-zinc-200">Quick Guide</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link to="/datasets" className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.04] hover:border-indigo-500/20 transition-colors block">
            <div className="text-lg mb-2">{"\u{1F4CB}"}</div>
            <h3 className="text-sm font-medium text-zinc-300 mb-1">1. Prepare Dataset</h3>
            <p className="text-xs text-zinc-500">Open the <span className="text-indigo-400">Dataset Manager</span> to create training data or use the Knowledge Manager.</p>
          </Link>
          <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.04]">
            <div className="text-lg mb-2">{"\u{2699}\u{FE0F}"}</div>
            <h3 className="text-sm font-medium text-zinc-300 mb-1">2. Configure & Train</h3>
            <p className="text-xs text-zinc-500">Pick a base model, set your params, and start training. QLoRA keeps VRAM usage low (~12GB for 7B models).</p>
          </div>
          <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.04]">
            <div className="text-lg mb-2">{"\u{1F680}"}</div>
            <h3 className="text-sm font-medium text-zinc-300 mb-1">3. Use Your Model</h3>
            <p className="text-xs text-zinc-500">After training, the model is auto-exported to GGUF and registered with Ollama. Use it in Chat or via API.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
