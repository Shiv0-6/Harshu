import http from "node:http";

const MASTER_KEY = "k7G3mP9xQ2wR5tY8uI1oL4jH6fD0sA3nB7vC9zX2eW=";
const keys = {};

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

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") { json(res, {}); return; }

  const url = req.url.replace(/\?.*/, "");

  if (url === "/health") return json(res, { status: "ok" });

  if (!auth(req)) return json(res, { detail: "Invalid or revoked API key" }, 401);

  if (url === "/v1/status") return json(res, { status: "healthy", ollama: "connected", models_loaded: models.length });

  if (url === "/v1/models" && req.method === "GET") return json(res, { models });

  if (url === "/v1/models/pull" && req.method === "POST") {
    const b = await body(req);
    models.push({ name: b.name + ":latest", size: Math.random() * 5e9 + 1e9, digest: Math.random().toString(36).slice(2), modified_at: new Date().toISOString() });
    return json(res, { status: "success" });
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

  json(res, { detail: "Not found" }, 404);
});

server.listen(8000, () => console.log("Dev API server running on http://localhost:8000"));
