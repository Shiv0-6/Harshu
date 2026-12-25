import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-1">
      {[0, 1, 2].map((i) => (
        <div key={i} className="w-1.5 h-1.5 rounded-full bg-indigo-400/80 animate-bounce"
          style={{ animationDelay: `${i * 150}ms`, animationDuration: '1s' }} />
      ))}
    </div>
  );
}

function AiAvatar() {
  return (
    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0 shadow-lg shadow-indigo-500/20">
      <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5 text-white">
        <path d="M13 10V3L4 14h7v7l9-11h-7z" fill="currentColor" />
      </svg>
    </div>
  );
}

function MemoryBadge({ context }) {
  if (!context) return null;
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-xs text-purple-400">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
      </svg>
      Memory active
    </div>
  );
}

export default function Playground() {
  const [models, setModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(1024);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [memoryContext, setMemoryContext] = useState("");
  const [savedMsg, setSavedMsg] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const saveTimeoutRef = useRef(null);

  useEffect(() => {
    api.listModels().then((data) => {
      const list = data.models || [];
      setModels(list);
      if (list.length > 0) setSelectedModel(list[0].name);
    });
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Auto-fetch memory context as user types
  useEffect(() => {
    if (!memoryEnabled || !input.trim() || input.length < 4) return;
    clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        const { context } = await api.getMemoryContext(input);
        setMemoryContext(context || "");
      } catch {}
    }, 600);
    return () => clearTimeout(saveTimeoutRef.current);
  }, [input, memoryEnabled]);

  async function handleSend(e) {
    e.preventDefault();
    if (!input.trim() || !selectedModel || loading) return;
    const userMsg = { role: "user", content: input.trim(), ts: Date.now() };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput("");
    setMemoryContext("");
    setLoading(true);
    try {
      // Build system message — merge user's system prompt + memory context
      let systemContent = systemPrompt || "";
      if (memoryEnabled && memoryContext) {
        systemContent = systemContent
          ? `${systemContent}\n\n${memoryContext}`
          : memoryContext;
      }
      const apiMessages = [
        ...(systemContent ? [{ role: "system", content: systemContent }] : []),
        ...updated.map(({ role, content }) => ({ role, content })),
      ];
      const res = await api.chatCompletion({ model: selectedModel, messages: apiMessages, temperature, max_tokens: maxTokens });
      const msg = res.choices?.[0]?.message;
      if (msg) {
        const withTs = { ...msg, ts: Date.now() };
        setMessages(prev => [...prev, withTs]);

        // Auto-save conversation to memory after every assistant reply
        if (memoryEnabled) {
          const toSave = [...updated, { role: msg.role, content: msg.content }];
          api.saveConversation(selectedModel, toSave.map(({ role, content }) => ({ role, content }))).then(() => {
            setSavedMsg(true);
            setTimeout(() => setSavedMsg(false), 2000);
          }).catch(() => {});
        }
      }
    } catch (err) {
      setMessages(prev => [...prev, { role: "assistant", content: `Error: ${err.message}`, ts: Date.now() }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  async function handleNewChat() {
    setMessages([]);
    setMemoryContext("");
  }

  const hasModels = models.length > 0;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0 mb-4">
        <div>
          <h2 className="text-2xl font-bold text-zinc-100 tracking-tight">Playground</h2>
          <p className="text-sm text-zinc-500 mt-1">Test your models with chat completions</p>
        </div>
        <div className="flex items-center gap-2">
          {savedMsg && (
            <span className="text-xs text-emerald-400 flex items-center gap-1">
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5"><path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" /></svg>
              Saved to memory
            </span>
          )}
          <MemoryBadge context={memoryContext} />
          {messages.length > 0 && (
            <button onClick={handleNewChat} className="btn-secondary !text-xs flex items-center gap-1.5">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182" />
              </svg>
              New Chat
            </button>
          )}
        </div>
      </div>

      {/* Controls bar */}
      <div className="flex-shrink-0 card mb-4">
        <div className="flex items-center gap-4 p-3.5 px-5 flex-wrap">
          <div className="flex items-center gap-2.5">
            <span className="text-label">Model</span>
            <select value={selectedModel} onChange={(e) => setSelectedModel(e.target.value)}
              className="px-3 py-1.5 bg-white/[0.03] border border-white/[0.08] rounded-lg text-sm text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer transition-all">
              {!hasModels && <option value="">No models</option>}
              {models.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-label">Temp</span>
            <input type="range" min="0" max="2" step="0.1" value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-20 accent-indigo-500 cursor-pointer" />
            <span className="text-xs text-zinc-400 font-mono w-7 text-right tabular-nums">{temperature}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-label">Tokens</span>
            <select value={maxTokens} onChange={(e) => setMaxTokens(parseInt(e.target.value))}
              className="px-2 py-1 bg-white/[0.03] border border-white/[0.08] rounded-lg text-xs text-zinc-300 focus:outline-none cursor-pointer">
              {[256, 512, 1024, 2048, 4096].map(v => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <button onClick={() => setShowSettings(!showSettings)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border ${showSettings ? "bg-indigo-500/15 text-indigo-400 border-indigo-500/30" : "bg-white/[0.03] text-zinc-500 border-white/[0.06] hover:text-zinc-300"}`}>
            System Prompt
          </button>
          {/* Memory toggle */}
          <button
            onClick={() => setMemoryEnabled(!memoryEnabled)}
            className={`ml-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border ${
              memoryEnabled ? "bg-purple-500/10 text-purple-400 border-purple-500/20" : "bg-white/[0.03] text-zinc-500 border-white/[0.06]"
            }`}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
            </svg>
            Memory {memoryEnabled ? "On" : "Off"}
          </button>
          <Link to="/memory" className="text-[11px] text-zinc-600 hover:text-zinc-400 transition-colors">View all →</Link>
          {messages.length > 0 && (
            <span className="text-[11px] text-zinc-600 tabular-nums">
              {messages.length} message{messages.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>
        {showSettings && (
          <div className="px-5 pb-3.5 border-t border-white/[0.04] pt-3">
            <textarea
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="You are a helpful assistant. (Leave blank for default)"
              rows={2}
              className="w-full rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto card p-6 space-y-5 mb-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/10 flex items-center justify-center mb-5 animate-float">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-7 h-7 text-indigo-400">
                <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
              </svg>
            </div>
            <p className="text-sm font-medium text-zinc-300">
              {hasModels ? "Start a conversation" : "No models available"}
            </p>
            <p className="text-xs text-zinc-600 mt-1.5 max-w-xs">
              {hasModels
                ? `Chatting with ${selectedModel}${memoryEnabled ? " · Memory on" : ""}`
                : "Pull a model from the Models page first"}
            </p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} slide-up`}>
            {msg.role === "assistant" && <AiAvatar />}
            <div className={`max-w-[70%] ${msg.role === "assistant" ? "ml-3" : ""}`}>
              <div className={`rounded-2xl px-4 py-3 ${
                msg.role === "user"
                  ? "bg-gradient-to-br from-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-500/15"
                  : "bg-white/[0.03] border border-white/[0.06] text-zinc-200"
              }`}>
                <div className="text-sm whitespace-pre-wrap break-words leading-relaxed">{msg.content}</div>
              </div>
              <p className={`text-[10px] mt-1.5 ${msg.role === "user" ? "text-right" : ""} text-zinc-700`}>
                {new Date(msg.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start slide-up">
            <AiAvatar />
            <div className="ml-3 bg-white/[0.03] border border-white/[0.06] rounded-2xl px-4 py-3">
              <TypingIndicator />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Memory context preview */}
      {memoryEnabled && memoryContext && (
        <div className="flex-shrink-0 mb-2 px-4 py-2.5 rounded-xl bg-purple-500/[0.06] border border-purple-500/20 text-xs text-purple-300 flex items-start gap-2">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5 mt-0.5 flex-shrink-0">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
          </svg>
          <span className="line-clamp-2 opacity-75">{memoryContext.split("\n")[0]}</span>
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSend} className="flex gap-3 flex-shrink-0">
        <div className="flex-1 relative">
          <input ref={inputRef} type="text" value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={hasModels ? "Type a message..." : "No models available"}
            disabled={loading || !hasModels}
            className="input-field !py-3.5 !pr-14" autoFocus />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06] text-[10px] text-zinc-600 font-mono">↵</kbd>
        </div>
        <button type="submit" disabled={loading || !input.trim() || !selectedModel}
          className="btn-primary !px-5 !py-3.5 flex items-center gap-2">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
          </svg>
          Send
        </button>
      </form>
    </div>
  );
}
