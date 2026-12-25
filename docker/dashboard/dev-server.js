import http from "node:http";

const MASTER_KEY = "k7G3mP9xQ2wR5tY8uI1oL4jH6fD0sA3nB7vC9zX2eW=";
const keys = {};
const serverStartTime = Date.now();

// --- Mock conversation memory ---
const mockMemory = {};
let memIdCounter = 1;

function saveMemoryConv(model, messages) {
  const id = `mem-${Date.now()}-${memIdCounter++}`;
  const firstUser = messages.find(m => m.role === "user");
  const summary = firstUser ? firstUser.content.slice(0, 120) : "Conversation";
  mockMemory[id] = { id, model, messages, summary, approved: false, created_at: Date.now() / 1000, updated_at: Date.now() / 1000 };
  return { id, summary, created_at: mockMemory[id].created_at };
}

function listMemoryConvs(approvedOnly = false, limit = 50) {
  return Object.values(mockMemory)
    .filter(c => !approvedOnly || c.approved)
    .sort((a, b) => b.updated_at - a.updated_at)
    .slice(0, limit)
    .map(c => ({ id: c.id, model: c.model, summary: c.summary, approved: c.approved, message_count: c.messages.length, created_at: c.created_at, updated_at: c.updated_at }));
}

function searchMemoryConvs(q, limit = 5) {
  const terms = q.toLowerCase().split(/\s+/);
  return Object.values(mockMemory)
    .filter(c => {
      const text = c.messages.map(m => m.content).join(" ").toLowerCase();
      return terms.every(t => text.includes(t));
    })
    .slice(0, limit);
}

function json(res, data, status = 200) {
  res.writeHead(status, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" });
  res.end(JSON.stringify(data));
}

function auth(req) {
  const h = req.headers.authorization || "";
  const token = h.replace("Bearer ", "");
  if (token === MASTER_KEY) return true;
  if (keys[token] && keys[token].active) return true;
  return false;
}

function body(req) {
  return new Promise((resolve) => {
    let d = "";
    req.on("data", (c) => (d += c));
    req.on("end", () => resolve(d ? JSON.parse(d) : {}));
  });
}

const models = [
  { name: "llama3.2:latest", size: 2e9, digest: "a6990ed6be41abc123", modified_at: "2026-12-20T10:30:00Z" },
  { name: "mistral:latest", size: 4.1e9, digest: "b7801fe7cf52def456", modified_at: "2026-12-19T08:15:00Z" },
];

// --- Pull progress tracking ---
const pullTasks = {};

function startPullTask(name) {
  const id = "pull-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
  const totalSize = Math.random() * 4e9 + 1e9;
  pullTasks[id] = { name, total: totalSize, downloaded: 0, startTime: Date.now(), status: "downloading", done: false };

  const interval = setInterval(() => {
    const task = pullTasks[id];
    if (!task) { clearInterval(interval); return; }
    const elapsed = (Date.now() - task.startTime) / 1000;
    const speed = totalSize / 8;
    task.downloaded = Math.min(task.total, speed * elapsed);

    if (elapsed > 7) task.status = "verifying";

    if (task.downloaded >= task.total) {
      task.status = "complete";
      task.done = true;
      task.downloaded = task.total;
      clearInterval(interval);
      models.push({ name: name + (name.includes(":") ? "" : ":latest"), size: totalSize, digest: Math.random().toString(36).slice(2), modified_at: new Date().toISOString() });
    }
  }, 200);

  return id;
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes.toFixed(0) + " B";
  if (bytes < 1e6) return (bytes / 1024).toFixed(1) + " KB";
  if (bytes < 1e9) return (bytes / 1e6).toFixed(1) + " MB";
  return (bytes / 1e9).toFixed(2) + " GB";
}

// --- Mock user profile ---
let mockProfile = {
  name: "", role: "", bio: "",
  goals: [], projects: [], people: [], interests: [],
  communication_style: "casual", response_length: "balanced",
  important_facts: "", custom_instructions: "", updated_at: 0,
};

function buildSystemPrompt(p) {
  if (!p.name && !p.role) return "";
  const lines = [];
  if (p.name) lines.push(`You are the personal AI assistant of ${p.name}.`);
  if (p.role) lines.push(`${p.name || "The user"} works as: ${p.role}.`);
  if (p.bio) lines.push(`Background: ${p.bio}`);
  if (p.goals?.length) lines.push(`Current goals: ${p.goals.join("; ")}.`);
  if (p.projects?.length) lines.push(`Active projects: ${p.projects.map(pr => pr.name + (pr.desc ? ` (${pr.desc})` : "")).join("; ")}.`);
  if (p.people?.length) lines.push(`Key people: ${p.people.map(pe => pe.name + (pe.role ? ` — ${pe.role}` : "")).join("; ")}.`);
  if (p.interests?.length) lines.push(`Interests: ${p.interests.join(", ")}.`);
  lines.push(`Communication style: ${p.communication_style}. Response length: ${p.response_length === "short" ? "concise" : p.response_length === "long" ? "detailed" : "balanced"}.`);
  if (p.important_facts) lines.push(`Important context: ${p.important_facts}`);
  if (p.custom_instructions) lines.push(p.custom_instructions);
  if (p.name) lines.push(`Always address ${p.name} by name. Be proactive and act like a trusted personal assistant. Never say 'As an AI' — just help directly.`);
  return lines.join("\n");
}

// --- Mock datasets ---
const mockDatasets = {
  "example_alpaca.json": {
    format: "alpaca",
    entries: [
      { instruction: "Explain what machine learning is", input: "", output: "Machine learning is a subset of artificial intelligence that enables systems to learn and improve from experience without being explicitly programmed. It focuses on developing algorithms that can access data and use it to learn for themselves." },
      { instruction: "Translate the following to French", input: "Hello, how are you?", output: "Bonjour, comment allez-vous?" },
      { instruction: "Write a haiku about programming", input: "", output: "Code flows like water\nBugs hide in the semicolons\nStack overflow saves" },
      { instruction: "What is the capital of Japan?", input: "", output: "The capital of Japan is Tokyo." },
    ],
  },
  "example_chat.json": {
    format: "chat",
    entries: [
      { conversations: [{ role: "system", content: "You are a helpful coding assistant." }, { role: "user", content: "How do I reverse a string in Python?" }, { role: "assistant", content: "You can reverse a string in Python using slicing: reversed_string = original_string[::-1]" }] },
      { conversations: [{ role: "user", content: "What is React?" }, { role: "assistant", content: "React is a JavaScript library for building user interfaces, maintained by Meta. It uses a component-based architecture and virtual DOM for efficient rendering." }] },
    ],
  },
};

// --- Fine-tuning job simulation ---
const finetuneJobs = {};

function simulateTraining(jobId) {
  const job = finetuneJobs[jobId];
  if (!job) return;
  const totalSteps = 100;
  job.total_steps = totalSteps;
  job.current_step = 0;
  job.loss = 3.5;
  job.epoch = 0;

  let step = 0;
  const phases = [
    { delay: 1000, fn: () => { job.status = "loading_model"; job.message = "Loading base model..."; } },
    { delay: 2000, fn: () => { job.status = "loading_dataset"; job.message = "Loading dataset..."; } },
    { delay: 1500, fn: () => { job.status = "training"; job.message = "Training started..."; } },
  ];

  let elapsed = 0;
  for (const phase of phases) {
    elapsed += phase.delay;
    setTimeout(phase.fn, elapsed);
  }

  setTimeout(() => {
    const trainInterval = setInterval(() => {
      if (job.status === "stopped") { clearInterval(trainInterval); return; }
      step++;
      job.current_step = step;
      job.loss = +(3.5 - (step / totalSteps) * 2.8 + (Math.random() - 0.5) * 0.2).toFixed(4);
      job.epoch = +(step / totalSteps * 3).toFixed(2);
      job.message = `Step ${step}/${totalSteps}`;

      if (step >= totalSteps) {
        clearInterval(trainInterval);
        job.status = "saving";
        job.message = "Saving model...";
        setTimeout(() => {
          job.status = "exporting";
          job.message = "Exporting to GGUF...";
          setTimeout(() => {
            job.status = "complete";
            job.message = "Training complete!";
          }, 3000);
        }, 2000);
      }
    }, 500);
  }, elapsed);
}

// --- System stats with realistic variation ---
function vary(base, range, min = 0, max = 100) {
  return Math.max(min, Math.min(max, base + (Math.random() - 0.5) * range));
}

function getSystemStats() {
  const uptimeSeconds = Math.floor((Date.now() - serverStartTime) / 1000) + 86400;
  return {
    gpu: {
      name: "NVIDIA A10G",
      utilization: Math.round(vary(42, 25)),
      memory_used: +vary(8.2, 2.5, 1, 24).toFixed(1),
      memory_total: 24,
      temperature: Math.round(vary(61, 10, 30, 95)),
      power_draw: Math.round(vary(85, 20, 30, 150)),
      power_limit: 150,
    },
    cpu: { utilization: Math.round(vary(23, 18, 2, 100)), cores: 4 },
    memory: { used: +vary(12.4, 3, 2, 32).toFixed(1), total: 32 },
    disk: {
      used: +(48.5 + models.length * 2).toFixed(1),
      total: 200,
    },
    uptime: uptimeSeconds,
    requests_today: 142 + Math.floor(Math.random() * 5),
  };
}

// --- Server ---
const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") { json(res, {}); return; }

  const url = req.url.replace(/\?.*/, "");
  const params = new URL(req.url, "http://localhost").searchParams;

  if (url === "/health") return json(res, { status: "ok" });

  // Login — public endpoint, no auth required
  if (url === "/v1/auth/login" && req.method === "POST") {
    const b = await body(req);
    const validUser = process.env.DASHBOARD_USERNAME || "admin";
    const validPass = process.env.DASHBOARD_PASSWORD || "admin";
    if (b.username === validUser && b.password === validPass) {
      return json(res, { token: MASTER_KEY, username: b.username });
    }
    return json(res, { detail: "Invalid username or password" }, 401);
  }

  if (!auth(req)) return json(res, { detail: "Invalid or revoked API key" }, 401);

  if (url === "/v1/status") return json(res, { status: "healthy", ollama: "connected", models_loaded: models.length });

  if (url === "/v1/models" && req.method === "GET") return json(res, { models });

  if (url === "/v1/models/pull" && req.method === "POST") {
    const b = await body(req);
    const taskId = startPullTask(b.name);
    return json(res, { task_id: taskId, status: "pulling" });
  }

  if (url === "/v1/models/pull/progress" && req.method === "GET") {
    const taskId = params.get("task_id");
    const task = pullTasks[taskId];
    if (!task) return json(res, { detail: "Task not found" }, 404);

    const elapsed = (Date.now() - task.startTime) / 1000;
    const speed = elapsed > 0 ? task.downloaded / elapsed : 0;

    return json(res, {
      progress: Math.min(100, Math.round((task.downloaded / task.total) * 100)),
      status: task.status,
      downloaded: formatBytes(task.downloaded),
      total: formatBytes(task.total),
      speed: task.done ? "" : formatBytes(speed) + "/s",
    });
  }

  if (url.match(/^\/v1\/models\/[^/]+\/info$/) && req.method === "GET") {
    const name = decodeURIComponent(url.replace("/v1/models/", "").replace("/info", ""));
    const model = models.find((m) => m.name === name);
    if (!model) return json(res, { detail: "Model not found" }, 404);
    const isLlama = name.includes("llama");
    const arch = isLlama ? "llama" : "mistral";
    return json(res, {
      modelfile: `FROM ${name}\nPARAMETER temperature 0.7\nPARAMETER top_p 0.9\nSYSTEM You are a helpful AI assistant.`,
      parameters: "temperature 0.7\ntop_p 0.9\nrepeat_penalty 1.1",
      template: "{{ if .System }}<|start_header_id|>system<|end_header_id|>\n{{ .System }}<|eot_id|>{{ end }}{{ if .Prompt }}<|start_header_id|>user<|end_header_id|>\n{{ .Prompt }}<|eot_id|>{{ end }}<|start_header_id|>assistant<|end_header_id|>\n{{ .Response }}<|eot_id|>",
      details: {
        parent_model: "",
        format: "gguf",
        family: arch,
        families: [arch],
        parameter_size: isLlama ? "3.2B" : "7B",
        quantization_level: "Q4_K_M",
      },
      model_info: {
        "general.architecture": arch,
        "general.file_type": 15,
        "general.parameter_count": isLlama ? 3210000000 : 7240000000,
        "general.quantization_version": 2,
        [`${arch}.attention.head_count`]: isLlama ? 32 : 32,
        [`${arch}.attention.head_count_kv`]: isLlama ? 8 : 8,
        [`${arch}.attention.layer_norm_rms_epsilon`]: 1e-5,
        [`${arch}.block_count`]: isLlama ? 26 : 32,
        [`${arch}.context_length`]: isLlama ? 131072 : 32768,
        [`${arch}.embedding_length`]: isLlama ? 3072 : 4096,
        [`${arch}.feed_forward_length`]: isLlama ? 8192 : 14336,
        [`${arch}.rope.dimension_count`]: 128,
      },
    });
  }

  if (url.startsWith("/v1/models/") && req.method === "DELETE") {
    const name = decodeURIComponent(url.replace("/v1/models/", ""));
    const idx = models.findIndex((m) => m.name === name);
    if (idx >= 0) models.splice(idx, 1);
    return json(res, { status: "deleted", model: name });
  }

  if (url === "/v1/chat/completions" && req.method === "POST") {
    const b = await body(req);
    const userMsg = b.messages?.[b.messages.length - 1]?.content || "";
    return json(res, {
      id: "chatcmpl-" + Date.now(),
      object: "chat.completion",
      model: b.model,
      choices: [{ index: 0, message: { role: "assistant", content: `This is a demo response from **${b.model}**. You said: "${userMsg}"\n\nThe real model will respond once deployed to AWS with Ollama.` }, finish_reason: "stop" }],
      usage: { prompt_tokens: 20, completion_tokens: 30, total_tokens: 50 },
    });
  }

  if (url === "/v1/keys" && req.method === "GET") {
    const list = Object.entries(keys).map(([k, v]) => ({ key_prefix: k.slice(0, 12) + "...", name: v.name, created: v.created, active: v.active }));
    return json(res, { keys: list });
  }

  if (url === "/v1/keys" && req.method === "POST") {
    const b = await body(req);
    const key = "hsk-" + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    keys[key] = { name: b.name, created: new Date().toISOString(), active: true };
    return json(res, { api_key: key, name: b.name, message: "Save this key" });
  }

  if (url === "/v1/keys/revoke" && req.method === "POST") {
    const b = await body(req);
    for (const k of Object.keys(keys)) {
      if (k.startsWith(b.key_prefix)) { keys[k].active = false; return json(res, { status: "revoked" }); }
    }
    return json(res, { detail: "Key not found" }, 404);
  }

  if (url === "/v1/system/stats" && req.method === "GET") {
    return json(res, getSystemStats());
  }

  // --- Fine-tuning mock endpoints ---
  if (url === "/v1/finetune/jobs" && req.method === "POST") {
    const b = await body(req);
    const jobId = "ft-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
    const job = { job_id: jobId, base_model: b.base_model, dataset: b.dataset_path, status: "queued", message: "Job queued...", created: Date.now() };
    finetuneJobs[jobId] = job;
    simulateTraining(jobId);
    return json(res, { job_id: jobId, status: "queued" });
  }

  if (url === "/v1/finetune/jobs" && req.method === "GET") {
    const jobs = Object.values(finetuneJobs).sort((a, b) => b.created - a.created);
    return json(res, { jobs });
  }

  if (url.match(/^\/v1\/finetune\/jobs\/[^/]+\/status$/) && req.method === "GET") {
    const jobId = url.split("/")[4];
    const job = finetuneJobs[jobId];
    if (!job) return json(res, { detail: "Job not found" }, 404);
    return json(res, { status: job.status, message: job.message, current_step: job.current_step || 0, total_steps: job.total_steps || 0, loss: job.loss || 0, epoch: job.epoch || 0 });
  }

  if (url.match(/^\/v1\/finetune\/jobs\/[^/]+\/stop$/) && req.method === "POST") {
    const jobId = url.split("/")[4];
    const job = finetuneJobs[jobId];
    if (!job) return json(res, { detail: "Job not running" }, 404);
    job.status = "stopped";
    job.message = "Job stopped by user";
    return json(res, { status: "stopped" });
  }

  if (url.match(/^\/v1\/finetune\/jobs\/[^/]+\/logs$/) && req.method === "GET") {
    return json(res, { lines: ["[INFO] Training started...\n", "[INFO] Loading model...\n", "[INFO] Step 10/100 loss=2.3421\n"] });
  }

  if (url === "/v1/finetune/datasets" && req.method === "GET") {
    const list = Object.entries(mockDatasets).map(([name, data]) => {
      const str = JSON.stringify(data.entries);
      return { name, size: str.length, path: `/data/datasets/${name}`, entries: data.entries.length, format: data.format };
    });
    return json(res, { datasets: list });
  }

  if (url === "/v1/finetune/datasets" && req.method === "POST") {
    const b = await body(req);
    const name = (b.name || "").replace(/[^a-zA-Z0-9_.-]/g, "") + (b.name?.endsWith(".json") ? "" : ".json");
    if (mockDatasets[name]) return json(res, { detail: "Dataset already exists" }, 409);
    mockDatasets[name] = { entries: b.entries || [], format: "alpaca" };
    return json(res, { name, entries: 0, status: "created" });
  }

  if (url.match(/^\/v1\/finetune\/datasets\/[^/]+\/entries\/\d+$/) && req.method === "PUT") {
    const parts = url.split("/");
    const name = decodeURIComponent(parts[4]);
    const idx = parseInt(parts[6]);
    const ds = mockDatasets[name];
    if (!ds) return json(res, { detail: "Dataset not found" }, 404);
    if (idx < 0 || idx >= ds.entries.length) return json(res, { detail: "Index out of range" }, 400);
    const b = await body(req);
    ds.entries[idx] = b.entry;
    return json(res, { index: idx, status: "updated" });
  }

  if (url.match(/^\/v1\/finetune\/datasets\/[^/]+\/entries\/\d+$/) && req.method === "DELETE") {
    const parts = url.split("/");
    const name = decodeURIComponent(parts[4]);
    const idx = parseInt(parts[6]);
    const ds = mockDatasets[name];
    if (!ds) return json(res, { detail: "Dataset not found" }, 404);
    if (idx < 0 || idx >= ds.entries.length) return json(res, { detail: "Index out of range" }, 400);
    ds.entries.splice(idx, 1);
    return json(res, { count: ds.entries.length, status: "deleted" });
  }

  if (url.match(/^\/v1\/finetune\/datasets\/[^/]+\/entries$/) && req.method === "POST") {
    const name = decodeURIComponent(url.split("/")[4]);
    const ds = mockDatasets[name];
    if (!ds) return json(res, { detail: "Dataset not found" }, 404);
    const b = await body(req);
    ds.entries.push(b.entry);
    return json(res, { index: ds.entries.length - 1, count: ds.entries.length, status: "added" });
  }

  if (url.match(/^\/v1\/finetune\/datasets\/[^/]+$/) && req.method === "GET") {
    const name = decodeURIComponent(url.replace("/v1/finetune/datasets/", ""));
    const ds = mockDatasets[name];
    if (!ds) return json(res, { detail: "Dataset not found" }, 404);
    return json(res, { name, entries: ds.entries, count: ds.entries.length, format: ds.format });
  }

  if (url.match(/^\/v1\/finetune\/datasets\/[^/]+$/) && req.method === "PUT") {
    const name = decodeURIComponent(url.replace("/v1/finetune/datasets/", ""));
    const ds = mockDatasets[name];
    if (!ds) return json(res, { detail: "Dataset not found" }, 404);
    const b = await body(req);
    ds.entries = b.entries || [];
    return json(res, { name, entries: ds.entries.length, status: "updated" });
  }

  if (url.match(/^\/v1\/finetune\/datasets\/[^/]+$/) && req.method === "DELETE") {
    const name = decodeURIComponent(url.replace("/v1/finetune/datasets/", ""));
    if (!mockDatasets[name]) return json(res, { detail: "Dataset not found" }, 404);
    delete mockDatasets[name];
    return json(res, { status: "deleted", name });
  }

  // --- Web Search endpoints ---
  if (url === "/v1/search" && req.method === "POST") {
    const b = await body(req);
    const q = b.query || "";
    const mockResults = [
      { title: `${q} — Overview`, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(q)}`, snippet: `${q} is a topic with significant relevance. According to recent sources, there have been major developments in this area including new research, tools, and applications.` },
      { title: `Latest ${q} News`, url: `https://news.ycombinator.com/search?q=${encodeURIComponent(q)}`, snippet: `Recent discussions and news about ${q}: developers are exploring new approaches, and the community is growing rapidly.` },
      { title: `${q} Guide 2025`, url: `https://example.com/guide`, snippet: `A comprehensive guide to ${q} covering the fundamentals, advanced topics, and practical applications in 2025.` },
    ].slice(0, b.max_results || 5);
    const context = `[Web Search Results for: ${q}]\n\n` + mockResults.map((r, i) => `${i+1}. ${r.title}\n   Source: ${r.url}\n   ${r.snippet}`).join("\n\n");
    return json(res, { query: q, results: mockResults, context });
  }

  if (url === "/v1/search/fetch" && req.method === "POST") {
    const b = await body(req);
    return json(res, { url: b.url, title: "Mock Page", content: `This is mock content for ${b.url}. In production, this would be the actual scraped text from the webpage.`, word_count: 150, error: null });
  }

  // --- Scraper endpoints ---
  if (url === "/v1/scraper/scrape" && req.method === "POST") {
    const b = await body(req);
    const mockPage = { url: b.url, title: `Page from ${b.url}`, content: `This is mock scraped content from ${b.url}.\n\nIn production, the real page content would be extracted here, cleaned of HTML tags, navigation, ads, and other non-content elements.\n\nThe main article text, headings, and paragraphs would be preserved for training.`, word_count: 450, error: null };
    const pages = b.crawl ? [mockPage, { url: b.url + "/page2", title: "Sub-page", content: "Sub-page content from crawling.", word_count: 120, error: null }] : [mockPage];
    return json(res, { pages, count: pages.length });
  }

  if (url === "/v1/scraper/to-dataset" && req.method === "POST") {
    const b = await body(req);
    const name = (b.dataset_name || "web-scraped-data") + ".json";
    const entries = b.urls.map(u => ({ text: `Content scraped from ${u}. This would be the real page content in production.` }));
    if (!mockDatasets[name]) mockDatasets[name] = { format: b.format || "completion", entries };
    else mockDatasets[name].entries = entries;
    return json(res, { dataset_name: name, entries: entries.length, pages_scraped: b.urls.length, pages_failed: 0, failed_urls: [], status: "saved" });
  }

  // --- Profile endpoints ---
  if (url === "/v1/profile" && req.method === "GET") {
    return json(res, { ...mockProfile, system_prompt: buildSystemPrompt(mockProfile) });
  }

  if (url === "/v1/profile" && req.method === "PUT") {
    const b = await body(req);
    mockProfile = { ...mockProfile, ...b, updated_at: Date.now() / 1000 };
    return json(res, { ...mockProfile, system_prompt: buildSystemPrompt(mockProfile) });
  }

  if (url === "/v1/profile/system-prompt" && req.method === "GET") {
    const sp = buildSystemPrompt(mockProfile);
    return json(res, { system_prompt: sp, has_profile: !!(mockProfile.name || mockProfile.role) });
  }

  if (url === "/v1/profile/generate-training" && req.method === "POST") {
    const p = mockProfile;
    if (!p.name && !p.role) return json(res, { detail: "Profile is empty" }, 400);
    const entries = [];
    if (p.name) entries.push({ instruction: "What is my name?", input: "", output: `Your name is ${p.name}.` });
    if (p.role) entries.push({ instruction: "What do I do for work?", input: "", output: `You work as ${p.role}.` });
    if (p.bio) entries.push({ instruction: "Give me a brief background about me.", input: "", output: p.bio });
    if (p.goals?.length) entries.push({ instruction: "What are my current goals?", input: "", output: `Your goals: ${p.goals.join("; ")}.` });
    const dsName = "my-profile-training.json";
    if (!mockDatasets[dsName]) mockDatasets[dsName] = { format: "alpaca", entries };
    else mockDatasets[dsName].entries = entries;
    return json(res, { dataset_name: dsName, entries: entries.length, status: "ready" });
  }

  // --- Memory endpoints ---
  if (url === "/v1/memory/conversations" && req.method === "POST") {
    const b = await body(req);
    return json(res, saveMemoryConv(b.model || "unknown", b.messages || []));
  }

  if (url.startsWith("/v1/memory/conversations") && req.method === "GET" && !url.includes("/v1/memory/conversations/")) {
    const approvedOnly = params.get("approved_only") === "true";
    const limit = parseInt(params.get("limit") || "50");
    return json(res, { conversations: listMemoryConvs(approvedOnly, limit) });
  }

  if (url.match(/^\/v1\/memory\/conversations\/[^/]+$/) && req.method === "GET") {
    const id = url.split("/")[4];
    const conv = mockMemory[id];
    if (!conv) return json(res, { detail: "Not found" }, 404);
    return json(res, conv);
  }

  if (url.match(/^\/v1\/memory\/conversations\/[^/]+\/approve$/) && req.method === "PUT") {
    const id = url.split("/")[4];
    const conv = mockMemory[id];
    if (!conv) return json(res, { detail: "Not found" }, 404);
    const b = await body(req);
    conv.approved = !!b.approved;
    conv.updated_at = Date.now() / 1000;
    return json(res, { status: "updated", approved: conv.approved });
  }

  if (url.match(/^\/v1\/memory\/conversations\/[^/]+$/) && req.method === "DELETE") {
    const id = url.split("/")[4];
    if (!mockMemory[id]) return json(res, { detail: "Not found" }, 404);
    delete mockMemory[id];
    return json(res, { status: "deleted" });
  }

  if (url === "/v1/memory/search" && req.method === "GET") {
    const q = params.get("q") || "";
    const limit = parseInt(params.get("limit") || "5");
    const results = searchMemoryConvs(q, limit);
    return json(res, { results });
  }

  if (url === "/v1/memory/context" && req.method === "GET") {
    const q = params.get("q") || "";
    const results = searchMemoryConvs(q, 3);
    if (!results.length) return json(res, { context: "", has_memory: false });
    const parts = ["[Memory: Relevant past conversations]"];
    for (const c of results) {
      const msgs = c.messages;
      for (let i = msgs.length - 1; i > 0; i--) {
        if (msgs[i].role === "assistant" && msgs[i-1].role === "user") {
          parts.push(`User previously asked: "${msgs[i-1].content.slice(0,200)}"\nYou answered: "${msgs[i].content.slice(0,300)}"`);
          break;
        }
      }
    }
    return json(res, { context: parts.join("\n\n"), has_memory: true });
  }

  if (url === "/v1/memory/export" && req.method === "POST") {
    const approved = Object.values(mockMemory).filter(c => c.approved);
    if (!approved.length) return json(res, { detail: "No approved conversations" }, 400);
    const b = await body(req);
    const format = b.format || "alpaca";
    const entries = [];
    for (const c of approved) {
      const msgs = c.messages;
      if (format === "chat") {
        entries.push({ conversations: msgs });
      } else {
        for (let i = 0; i < msgs.length - 1; i++) {
          if (msgs[i].role === "user" && msgs[i+1].role === "assistant") {
            entries.push({ instruction: msgs[i].content, input: "", output: msgs[i+1].content });
            i++;
          }
        }
      }
    }
    const name = (b.name || "memory-training-data") + ".json";
    if (!mockDatasets[name]) mockDatasets[name] = { format, entries };
    else mockDatasets[name].entries = entries;
    return json(res, { name, entries: entries.length, format, status: "exported" });
  }

  json(res, { detail: "Not found" }, 404);
});

server.listen(8000, () => console.log("Dev API server running on http://localhost:8000"));
