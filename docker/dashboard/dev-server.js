import http from "node:http";

const MASTER_KEY = "k7G3mP9xQ2wR5tY8uI1oL4jH6fD0sA3nB7vC9zX2eW=";
const keys = {};
const serverStartTime = Date.now();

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

  json(res, { detail: "Not found" }, 404);
});

server.listen(8000, () => console.log("Dev API server running on http://localhost:8000"));
