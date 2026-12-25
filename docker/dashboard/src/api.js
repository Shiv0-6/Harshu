const BASE = "/api";

function headers() {
  const token = localStorage.getItem("api_key") || "";
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { headers: headers(), ...opts });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed: ${res.status}`);
  }
  return res.json();
}

export const api = {
  health: () => fetch(`${BASE}/health`).then((r) => r.json()),
  status: () => request("/v1/status"),
  listModels: () => request("/v1/models"),
  pullModel: (name) => request("/v1/models/pull", { method: "POST", body: JSON.stringify({ name }) }),
  pullProgress: (taskId) => request(`/v1/models/pull/progress?task_id=${taskId}`),
  deleteModel: (name) => request(`/v1/models/${encodeURIComponent(name)}`, { method: "DELETE" }),
  modelInfo: (name) => request(`/v1/models/${encodeURIComponent(name)}/info`),
  chatCompletion: (payload) => request("/v1/chat/completions", { method: "POST", body: JSON.stringify(payload) }),
  listKeys: () => request("/v1/keys"),
  createKey: (name) => request("/v1/keys", { method: "POST", body: JSON.stringify({ name }) }),
  revokeKey: (keyPrefix) => request("/v1/keys/revoke", { method: "POST", body: JSON.stringify({ key_prefix: keyPrefix }) }),
  systemStats: () => request("/v1/system/stats"),

  // Fine-tuning
  startFinetune: (config) => request("/v1/finetune/jobs", { method: "POST", body: JSON.stringify(config) }),
  listFinetuneJobs: () => request("/v1/finetune/jobs"),
  finetuneStatus: (jobId) => request(`/v1/finetune/jobs/${jobId}/status`),
  finetuneLogs: (jobId) => request(`/v1/finetune/jobs/${jobId}/logs`),
  stopFinetune: (jobId) => request(`/v1/finetune/jobs/${jobId}/stop`, { method: "POST" }),
  listDatasets: () => request("/v1/finetune/datasets"),
};
