import { useState, useEffect } from "react";
import { api } from "../api";

const TEMPLATES = {
  alpaca: { instruction: "", input: "", output: "" },
  chat: { conversations: [{ role: "system", content: "" }, { role: "user", content: "" }, { role: "assistant", content: "" }] },
  completion: { text: "" },
};

const FORMAT_LABELS = {
  alpaca: "Alpaca (instruction / input / output)",
  chat: "Chat (conversations)",
  completion: "Completion (raw text)",
};

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1e6) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1e6).toFixed(1) + " MB";
}

function Badge({ children, color = "zinc" }) {
  const colors = {
    zinc: "bg-zinc-500/20 text-zinc-400",
    indigo: "bg-indigo-500/20 text-indigo-400",
    emerald: "bg-emerald-500/20 text-emerald-400",
    amber: "bg-amber-500/20 text-amber-400",
  };
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${colors[color]}`}>{children}</span>;
}

function AlpacaEditor({ entry, onChange }) {
  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs font-medium text-zinc-400 mb-1">Instruction</label>
        <textarea
          value={entry.instruction || ""}
          onChange={(e) => onChange({ ...entry, instruction: e.target.value })}
          rows={2}
          className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 resize-none"
          placeholder="What should the model do?"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-zinc-400 mb-1">Input <span className="text-zinc-600">(optional context)</span></label>
        <textarea
          value={entry.input || ""}
          onChange={(e) => onChange({ ...entry, input: e.target.value })}
          rows={2}
          className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 resize-none"
          placeholder="Additional context or data"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-zinc-400 mb-1">Output <span className="text-amber-400">*</span></label>
        <textarea
          value={entry.output || ""}
          onChange={(e) => onChange({ ...entry, output: e.target.value })}
          rows={3}
          className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 resize-none"
          placeholder="The desired response"
        />
      </div>
    </div>
  );
}

function ChatEditor({ entry, onChange }) {
  const conversations = entry.conversations || [];

  function updateMsg(idx, field, value) {
    const updated = [...conversations];
    updated[idx] = { ...updated[idx], [field]: value };
    onChange({ ...entry, conversations: updated });
  }

  function addMessage() {
    const lastRole = conversations.length > 0 ? conversations[conversations.length - 1].role : "system";
    const nextRole = lastRole === "user" ? "assistant" : "user";
    onChange({ ...entry, conversations: [...conversations, { role: nextRole, content: "" }] });
  }

  function removeMessage(idx) {
    onChange({ ...entry, conversations: conversations.filter((_, i) => i !== idx) });
  }

  const roleColors = { system: "text-purple-400", user: "text-blue-400", assistant: "text-emerald-400" };

  return (
    <div className="space-y-2">
      {conversations.map((msg, idx) => (
        <div key={idx} className="flex gap-2 items-start">
          <select
            value={msg.role}
            onChange={(e) => updateMsg(idx, "role", e.target.value)}
            className={`shrink-0 w-24 rounded-lg bg-white/[0.04] border border-white/[0.06] px-2 py-2 text-xs font-medium ${roleColors[msg.role] || "text-zinc-400"}`}
          >
            <option value="system">system</option>
            <option value="user">user</option>
            <option value="assistant">assistant</option>
          </select>
          <textarea
            value={msg.content}
            onChange={(e) => updateMsg(idx, "content", e.target.value)}
            rows={2}
            className="flex-1 rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 resize-none"
            placeholder={`${msg.role} message...`}
          />
          <button onClick={() => removeMessage(idx)} className="shrink-0 mt-1 p-1.5 rounded-lg text-zinc-600 hover:text-red-400 hover:bg-red-500/10 transition-colors">
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path fillRule="evenodd" d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.519.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z" clipRule="evenodd" /></svg>
          </button>
        </div>
      ))}
      <button onClick={addMessage} className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors">+ Add message</button>
    </div>
  );
}

function CompletionEditor({ entry, onChange }) {
  return (
    <div>
      <label className="block text-xs font-medium text-zinc-400 mb-1">Text</label>
      <textarea
        value={entry.text || ""}
        onChange={(e) => onChange({ ...entry, text: e.target.value })}
        rows={4}
        className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 resize-none"
        placeholder="Raw training text..."
      />
    </div>
  );
}

function EntryEditor({ entry, format, onChange }) {
  if (format === "chat") return <ChatEditor entry={entry} onChange={onChange} />;
  if (format === "completion") return <CompletionEditor entry={entry} onChange={onChange} />;
  return <AlpacaEditor entry={entry} onChange={onChange} />;
}

function EntryPreview({ entry, format }) {
  if (format === "alpaca") {
    return (
      <div className="text-xs space-y-1">
        <p><span className="text-indigo-400 font-medium">Q:</span> <span className="text-zinc-300">{entry.instruction}</span></p>
        {entry.input && <p><span className="text-zinc-500 font-medium">Context:</span> <span className="text-zinc-400">{entry.input}</span></p>}
        <p><span className="text-emerald-400 font-medium">A:</span> <span className="text-zinc-300">{entry.output}</span></p>
      </div>
    );
  }
  if (format === "chat") {
    return (
      <div className="text-xs space-y-0.5">
        {(entry.conversations || []).map((m, i) => (
          <p key={i}><span className={`font-medium ${m.role === "user" ? "text-blue-400" : m.role === "assistant" ? "text-emerald-400" : "text-purple-400"}`}>{m.role}:</span> <span className="text-zinc-300">{m.content?.slice(0, 100)}{m.content?.length > 100 ? "..." : ""}</span></p>
        ))}
      </div>
    );
  }
  return <p className="text-xs text-zinc-300">{entry.text?.slice(0, 200)}{entry.text?.length > 200 ? "..." : ""}</p>;
}

function KnowledgeWizard({ format, onAdd }) {
  const [mode, setMode] = useState("teach");
  const [topic, setTopic] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [context, setContext] = useState("");

  function generate() {
    if (format === "alpaca") {
      if (mode === "teach") {
        onAdd({ instruction: `Explain ${topic}`, input: context, output: answer || `[Write the answer about ${topic} here]` });
      } else if (mode === "qa") {
        onAdd({ instruction: question, input: context, output: answer });
      } else if (mode === "correct") {
        onAdd({ instruction: question, input: context || "Previous incorrect response", output: answer });
      }
    } else if (format === "chat") {
      const conv = [];
      if (context) conv.push({ role: "system", content: context });
      conv.push({ role: "user", content: mode === "teach" ? `Tell me about ${topic}` : question });
      conv.push({ role: "assistant", content: answer || `[Write response here]` });
      onAdd({ conversations: conv });
    } else {
      onAdd({ text: mode === "teach" ? `Topic: ${topic}\n\n${answer}` : `Q: ${question}\nA: ${answer}` });
    }
    setTopic(""); setQuestion(""); setAnswer(""); setContext("");
  }

  return (
    <div className="glass rounded-2xl p-6 space-y-4 border border-indigo-500/20">
      <div className="flex items-center gap-2">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-5 h-5 text-indigo-400">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 18v-5.25m0 0a6.01 6.01 0 001.5-.189m-1.5.189a6.01 6.01 0 01-1.5-.189m3.75 7.478a12.06 12.06 0 01-4.5 0m3.75 2.383a14.406 14.406 0 01-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 10-7.517 0c.85.493 1.509 1.333 1.509 2.316V18" />
        </svg>
        <h3 className="text-sm font-semibold text-zinc-200">Knowledge Manager</h3>
      </div>
      <p className="text-xs text-zinc-500">Quickly create training entries — tell the model what you want it to learn.</p>

      <div className="flex gap-2">
        {[
          { key: "teach", label: "Teach Topic" },
          { key: "qa", label: "Q&A Pair" },
          { key: "correct", label: "Correct Behavior" },
        ].map((m) => (
          <button
            key={m.key}
            onClick={() => setMode(m.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              mode === m.key ? "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30" : "bg-white/[0.03] text-zinc-500 border border-white/[0.06] hover:text-zinc-300"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {mode === "teach" && (
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">What topic should the model learn about?</label>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600"
              placeholder="e.g., quantum computing, React hooks, company policies..."
            />
          </div>
        )}

        {(mode === "qa" || mode === "correct") && (
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">{mode === "correct" ? "What question does it get wrong?" : "Question"}</label>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              rows={2}
              className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 resize-none"
              placeholder={mode === "correct" ? "What question does the model answer incorrectly?" : "The question or instruction"}
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1">{mode === "correct" ? "Correct answer" : "Answer / Knowledge"}</label>
          <textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            rows={3}
            className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 resize-none"
            placeholder={mode === "correct" ? "The correct response you want" : "The knowledge or response to teach"}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1">System context <span className="text-zinc-600">(optional)</span></label>
          <input
            value={context}
            onChange={(e) => setContext(e.target.value)}
            className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600"
            placeholder="e.g., You are a helpful coding assistant"
          />
        </div>
      </div>

      <button
        onClick={generate}
        disabled={mode === "teach" ? !topic : !question || !answer}
        className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-40 transition-colors"
      >
        + Add Training Entry
      </button>
    </div>
  );
}

export default function DatasetManager() {
  const [datasets, setDatasets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [openDataset, setOpenDataset] = useState(null);
  const [entries, setEntries] = useState([]);
  const [format, setFormat] = useState("alpaca");
  const [entriesLoading, setEntriesLoading] = useState(false);

  const [editingIdx, setEditingIdx] = useState(null);
  const [editEntry, setEditEntry] = useState(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newFormat, setNewFormat] = useState("alpaca");
  const [creating, setCreating] = useState(false);

  const [showWizard, setShowWizard] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadDatasets(); }, []);

  useEffect(() => {
    if (success) { const t = setTimeout(() => setSuccess(""), 3000); return () => clearTimeout(t); }
  }, [success]);

  async function loadDatasets() {
    try {
      const data = await api.listDatasets();
      setDatasets(data.datasets || []);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  async function openDs(name) {
    setEntriesLoading(true);
    setError("");
    try {
      const data = await api.getDataset(name);
      setOpenDataset(name);
      setEntries(data.entries || []);
      setFormat(data.format || "alpaca");
    } catch (e) { setError(e.message); }
    finally { setEntriesLoading(false); }
  }

  async function createDs(e) {
    e.preventDefault();
    setCreating(true);
    setError("");
    try {
      await api.createDataset(newName, []);
      setShowCreate(false);
      setNewName("");
      setSuccess("Dataset created!");
      loadDatasets();
    } catch (e) { setError(e.message); }
    finally { setCreating(false); }
  }

  async function deleteDs(name) {
    if (!confirm(`Delete dataset "${name}"? This cannot be undone.`)) return;
    try {
      await api.deleteDataset(name);
      if (openDataset === name) { setOpenDataset(null); setEntries([]); }
      setSuccess("Dataset deleted");
      loadDatasets();
    } catch (e) { setError(e.message); }
  }

  async function saveEntry(idx) {
    setSaving(true);
    try {
      await api.updateDatasetEntry(openDataset, idx, editEntry);
      const updated = [...entries];
      updated[idx] = editEntry;
      setEntries(updated);
      setEditingIdx(null);
      setEditEntry(null);
      setSuccess("Entry updated");
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  async function deleteEntry(idx) {
    try {
      await api.deleteDatasetEntry(openDataset, idx);
      setEntries(entries.filter((_, i) => i !== idx));
      if (editingIdx === idx) { setEditingIdx(null); setEditEntry(null); }
      setSuccess("Entry removed");
    } catch (e) { setError(e.message); }
  }

  async function addEntry(entry) {
    setSaving(true);
    try {
      await api.addDatasetEntry(openDataset, entry);
      setEntries([...entries, entry]);
      setSuccess("Entry added!");
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  function addBlankEntry() {
    const template = JSON.parse(JSON.stringify(TEMPLATES[format] || TEMPLATES.alpaca));
    setEntries([...entries, template]);
    setEditingIdx(entries.length);
    setEditEntry(template);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-100">
            {openDataset ? (
              <span className="flex items-center gap-2">
                <button onClick={() => { setOpenDataset(null); setEntries([]); setEditingIdx(null); }} className="text-zinc-500 hover:text-zinc-300 transition-colors">
                  <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5"><path fillRule="evenodd" d="M17 10a.75.75 0 01-.75.75H5.612l4.158 3.96a.75.75 0 11-1.04 1.08l-5.5-5.25a.75.75 0 010-1.08l5.5-5.25a.75.75 0 111.04 1.08L5.612 9.25H16.25A.75.75 0 0117 10z" clipRule="evenodd" /></svg>
                </button>
                <span className="font-mono">{openDataset}</span>
                <Badge color="indigo">{format}</Badge>
                <Badge color="zinc">{entries.length} entries</Badge>
              </span>
            ) : "Dataset Manager"}
          </h1>
          {!openDataset && <p className="text-sm text-zinc-400 mt-1">Create, edit, and manage training datasets for fine-tuning</p>}
        </div>
        {!openDataset && (
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 transition-colors"
          >
            {showCreate ? "Cancel" : "+ New Dataset"}
          </button>
        )}
      </div>

      {error && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>}
      {success && <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">{success}</div>}

      {/* Create Form */}
      {showCreate && !openDataset && (
        <form onSubmit={createDs} className="glass rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-zinc-200">Create New Dataset</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">Dataset Name</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600"
                placeholder="my-training-data"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">Format</label>
              <select
                value={newFormat}
                onChange={(e) => setNewFormat(e.target.value)}
                className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200"
              >
                {Object.entries(FORMAT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
          </div>
          <button type="submit" disabled={creating} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-50 transition-colors">
            {creating ? "Creating..." : "Create Dataset"}
          </button>
        </form>
      )}

      {/* Dataset List */}
      {!openDataset && (
        <div className="glass rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.06]">
            <h2 className="text-sm font-semibold text-zinc-200">Your Datasets</h2>
          </div>
          {loading ? (
            <div className="p-12 text-center">
              <div className="inline-block w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : datasets.length === 0 ? (
            <div className="p-12 text-center text-zinc-500">
              <p className="text-3xl mb-2">{"\uD83D\uDCC1"}</p>
              <p className="text-sm">No datasets yet</p>
              <p className="text-xs text-zinc-600 mt-1">Create one to start building training data</p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.04]">
              {datasets.map((ds) => (
                <div key={ds.name} className="px-6 py-4 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                  <div className="flex items-center gap-4 cursor-pointer flex-1" onClick={() => openDs(ds.name)}>
                    <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center">
                      <svg viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5 text-indigo-400">
                        <path d="M3 3.5A1.5 1.5 0 014.5 2h6.879a1.5 1.5 0 011.06.44l4.122 4.12A1.5 1.5 0 0117 7.622V16.5a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 013 16.5v-13z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-zinc-200 font-mono">{ds.name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge color="indigo">{ds.format || "unknown"}</Badge>
                        <span className="text-xs text-zinc-500">{ds.entries || 0} entries</span>
                        <span className="text-xs text-zinc-600">{formatBytes(ds.size)}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); deleteDs(ds.name); }}
                    className="p-2 rounded-lg text-zinc-600 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                  >
                    <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path fillRule="evenodd" d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.519.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z" clipRule="evenodd" /></svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Dataset Editor */}
      {openDataset && (
        <>
          {/* Toolbar */}
          <div className="flex items-center gap-2">
            <button
              onClick={addBlankEntry}
              className="px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.06] text-sm text-zinc-300 hover:bg-white/[0.08] transition-colors"
            >
              + Add Entry
            </button>
            <button
              onClick={() => setShowWizard(!showWizard)}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-all border ${
                showWizard ? "bg-indigo-500/15 text-indigo-400 border-indigo-500/30" : "bg-white/[0.04] text-zinc-300 border-white/[0.06] hover:bg-white/[0.08]"
              }`}
            >
              Knowledge Manager
            </button>
          </div>

          {/* Knowledge Wizard */}
          {showWizard && <KnowledgeWizard format={format} onAdd={addEntry} />}

          {/* Entries */}
          {entriesLoading ? (
            <div className="glass rounded-2xl p-12 text-center">
              <div className="inline-block w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : entries.length === 0 ? (
            <div className="glass rounded-2xl p-12 text-center text-zinc-500">
              <p className="text-sm">Empty dataset. Add entries above or use the Knowledge Manager.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {entries.map((entry, idx) => (
                <div key={idx} className="glass rounded-xl overflow-hidden">
                  <div className="px-5 py-3 flex items-center justify-between border-b border-white/[0.04]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-zinc-500">#{idx + 1}</span>
                      {editingIdx === idx && <Badge color="amber">editing</Badge>}
                    </div>
                    <div className="flex items-center gap-1">
                      {editingIdx === idx ? (
                        <>
                          <button onClick={() => saveEntry(idx)} disabled={saving} className="px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-400 text-xs hover:bg-emerald-500/20 transition-colors">
                            {saving ? "Saving..." : "Save"}
                          </button>
                          <button onClick={() => { setEditingIdx(null); setEditEntry(null); }} className="px-2.5 py-1 rounded-md bg-zinc-500/10 text-zinc-400 text-xs hover:bg-zinc-500/20 transition-colors">
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => { setEditingIdx(idx); setEditEntry(JSON.parse(JSON.stringify(entry))); }}
                          className="px-2.5 py-1 rounded-md bg-indigo-500/10 text-indigo-400 text-xs hover:bg-indigo-500/20 transition-colors"
                        >
                          Edit
                        </button>
                      )}
                      <button
                        onClick={() => deleteEntry(idx)}
                        className="px-2.5 py-1 rounded-md bg-red-500/10 text-red-400 text-xs hover:bg-red-500/20 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <div className="px-5 py-4">
                    {editingIdx === idx ? (
                      <EntryEditor entry={editEntry} format={format} onChange={setEditEntry} />
                    ) : (
                      <EntryPreview entry={entry} format={format} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
