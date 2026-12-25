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

  // Web Search
  webSearch: (query, maxResults = 5, fetchPages = false) => request("/v1/search", { method: "POST", body: JSON.stringify({ query, max_results: maxResults, fetch_pages: fetchPages }) }),
  fetchPage: (url) => request("/v1/search/fetch", { method: "POST", body: JSON.stringify({ url }) }),

  // Web Scraper
  scrapeUrl: (url, crawl = false, maxLinks = 5) => request("/v1/scraper/scrape", { method: "POST", body: JSON.stringify({ url, crawl, max_links: maxLinks }) }),
  scrapeToDataset: (urls, datasetName, format = "completion") => request("/v1/scraper/to-dataset", { method: "POST", body: JSON.stringify({ urls, dataset_name: datasetName, format }) }),

  // Profile
  getProfile: () => request("/v1/profile"),
  saveProfile: (data) => request("/v1/profile", { method: "PUT", body: JSON.stringify(data) }),
  getSystemPrompt: () => request("/v1/profile/system-prompt"),
  generateProfileTraining: (name = "my-profile-training") => request("/v1/profile/generate-training", { method: "POST", body: JSON.stringify({ dataset_name: name }) }),

  // Memory
  saveConversation: (model, messages) => request("/v1/memory/conversations", { method: "POST", body: JSON.stringify({ model, messages }) }),
  listMemory: (approvedOnly = false, limit = 50) => request(`/v1/memory/conversations?approved_only=${approvedOnly}&limit=${limit}`),
  getMemoryConversation: (id) => request(`/v1/memory/conversations/${id}`),
  searchMemory: (q, limit = 5) => request(`/v1/memory/search?q=${encodeURIComponent(q)}&limit=${limit}`),
  getMemoryContext: (q) => request(`/v1/memory/context?q=${encodeURIComponent(q)}`),
  approveMemory: (id, approved) => request(`/v1/memory/conversations/${id}/approve`, { method: "PUT", body: JSON.stringify({ approved }) }),
  deleteMemory: (id) => request(`/v1/memory/conversations/${id}`, { method: "DELETE" }),
  exportMemory: (format = "alpaca", name = "memory-training-data") => request("/v1/memory/export", { method: "POST", body: JSON.stringify({ format, name }) }),

  // Dataset CRUD
  getDataset: (name) => request(`/v1/finetune/datasets/${encodeURIComponent(name)}`),
  createDataset: (name, entries = []) => request("/v1/finetune/datasets", { method: "POST", body: JSON.stringify({ name, entries }) }),
  updateDataset: (name, entries) => request(`/v1/finetune/datasets/${encodeURIComponent(name)}`, { method: "PUT", body: JSON.stringify({ entries }) }),
  deleteDataset: (name) => request(`/v1/finetune/datasets/${encodeURIComponent(name)}`, { method: "DELETE" }),
  addDatasetEntry: (name, entry) => request(`/v1/finetune/datasets/${encodeURIComponent(name)}/entries`, { method: "POST", body: JSON.stringify({ entry }) }),
  updateDatasetEntry: (name, index, entry) => request(`/v1/finetune/datasets/${encodeURIComponent(name)}/entries/${index}`, { method: "PUT", body: JSON.stringify({ entry }) }),
  deleteDatasetEntry: (name, index) => request(`/v1/finetune/datasets/${encodeURIComponent(name)}/entries/${index}`, { method: "DELETE" }),
};
