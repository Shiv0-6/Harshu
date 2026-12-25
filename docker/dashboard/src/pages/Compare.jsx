import { useState, useEffect, useRef } from "react";
import { api } from "../api";

function AiAvatar({ color }) {
  return (
    <div className={`w-7 h-7 rounded-lg bg-gradient-to-br ${color} flex items-center justify-center flex-shrink-0 shadow-lg`}>
      <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5 text-white">
        <path d="M13 10V3L4 14h7v7l9-11h-7z" fill="currentColor" />
      </svg>
    </div>
  );
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1 px-1">
      {[0, 1, 2].map(i => (
        <div key={i} className="w-1.5 h-1.5 rounded-full bg-indigo-400/80 animate-bounce"
          style={{ animationDelay: `${i * 150}ms`, animationDuration: "1s" }} />
      ))}
    </div>
  );
}

function ChatPanel({ label, modelName, messages, loading, color, emptyIcon }) {
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  return (
    <div className="flex flex-col flex-1 min-w-0 card overflow-hidden">
      {/* Panel header */}
      <div className="card-header flex items-center gap-2.5 flex-shrink-0">
        <AiAvatar color={color} />
        <div>
          <p className="text-sm font-semibold text-zinc-200">{label}</p>
          <p className="text-[11px] text-zinc-500 font-mono">{modelName || "No model"}</p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-[300px]">
        {messages.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center h-full text-center opacity-50">
            <div className="text-3xl mb-2">{emptyIcon}</div>
            <p className="text-xs text-zinc-500">Waiting for input...</p>
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} slide-up`}>
            {msg.role === "assistant" && <AiAvatar color={color} />}
            <div className={`max-w-[85%] ${msg.role === "assistant" ? "ml-2.5" : ""}`}>
              <div className={`rounded-2xl px-3.5 py-2.5 ${
                msg.role === "user"
                  ? "bg-gradient-to-br from-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-500/15"
                  : "bg-white/[0.03] border border-white/[0.06] text-zinc-200"
              }`}>
                <div className="text-sm whitespace-pre-wrap break-words leading-relaxed">{msg.content}</div>
              </div>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start slide-up">
            <AiAvatar color={color} />
            <div className="ml-2.5 bg-white/[0.03] border border-white/[0.06] rounded-2xl px-4 py-3">
              <TypingDots />
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}

export default function Compare() {
  const [models, setModels] = useState([]);
  const [modelA, setModelA] = useState("");
  const [modelB, setModelB] = useState("");
  const [messagesA, setMessagesA] = useState([]);
  const [messagesB, setMessagesB] = useState([]);
  const [loadingA, setLoadingA] = useState(false);
  const [loadingB, setLoadingB] = useState(false);
  const [input, setInput] = useState("");
  const [timeA, setTimeA] = useState(null);
  const [timeB, setTimeB] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    api.listModels().then(data => {
      const list = data.models || [];
      setModels(list);
      if (list.length >= 1) setModelA(list[0].name);
      if (list.length >= 2) setModelB(list[1].name);
      else if (list.length >= 1) setModelB(list[0].name);
    });
  }, []);

  async function handleSend(e) {
    e.preventDefault();
    if (!input.trim() || !modelA || !modelB) return;
    const userMsg = { role: "user", content: input.trim() };

    setMessagesA(prev => [...prev, userMsg]);
    setMessagesB(prev => [...prev, userMsg]);
    setInput("");
    setLoadingA(true);
    setLoadingB(true);

    const historyA = [...messagesA, userMsg].map(({ role, content }) => ({ role, content }));
    const historyB = [...messagesB, userMsg].map(({ role, content }) => ({ role, content }));

    const startA = performance.now();
    const startB = performance.now();

    api.chatCompletion({ model: modelA, messages: historyA, temperature: 0.7 })
      .then(res => {
        setTimeA(((performance.now() - startA) / 1000).toFixed(2));
        const msg = res.choices?.[0]?.message;
        if (msg) setMessagesA(prev => [...prev, { ...msg }]);
      })
      .catch(err => setMessagesA(prev => [...prev, { role: "assistant", content: `Error: ${err.message}` }]))
      .finally(() => setLoadingA(false));

    api.chatCompletion({ model: modelB, messages: historyB, temperature: 0.7 })
      .then(res => {
        setTimeB(((performance.now() - startB) / 1000).toFixed(2));
        const msg = res.choices?.[0]?.message;
        if (msg) setMessagesB(prev => [...prev, { ...msg }]);
      })
      .catch(err => setMessagesB(prev => [...prev, { role: "assistant", content: `Error: ${err.message}` }]))
      .finally(() => setLoadingB(false));

    inputRef.current?.focus();
  }

  function handleClear() {
    setMessagesA([]);
    setMessagesB([]);
    setTimeA(null);
    setTimeB(null);
  }

  const hasModels = models.length > 0;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0 mb-4">
        <div>
          <h2 className="text-2xl font-bold text-zinc-100 tracking-tight">Model Comparison</h2>
          <p className="text-sm text-zinc-500 mt-1">Compare responses from two models side by side</p>
        </div>
        <div className="flex items-center gap-3">
          {(messagesA.length > 0 || messagesB.length > 0) && (
            <button onClick={handleClear} className="btn-secondary !text-xs flex items-center gap-1.5">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182" />
              </svg>
              Clear Both
            </button>
          )}
        </div>
      </div>

      {/* Model Selectors */}
      <div className="grid grid-cols-2 gap-4 flex-shrink-0 mb-4">
        <div className="card p-3.5 px-5 flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600" />
          <span className="text-label">Model A</span>
          <select value={modelA} onChange={e => setModelA(e.target.value)}
            className="flex-1 px-3 py-1.5 bg-white/[0.03] border border-white/[0.08] rounded-lg text-sm text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer">
            {!hasModels && <option value="">No models</option>}
            {models.map(m => <option key={m.name} value={m.name}>{m.name}</option>)}
          </select>
          {timeA && <span className={`text-xs font-mono tabular-nums ${timeA < timeB ? "text-emerald-400" : "text-zinc-500"}`}>{timeA}s</span>}
        </div>
        <div className="card p-3.5 px-5 flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600" />
          <span className="text-label">Model B</span>
          <select value={modelB} onChange={e => setModelB(e.target.value)}
            className="flex-1 px-3 py-1.5 bg-white/[0.03] border border-white/[0.08] rounded-lg text-sm text-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 cursor-pointer">
            {!hasModels && <option value="">No models</option>}
            {models.map(m => <option key={m.name} value={m.name}>{m.name}</option>)}
          </select>
          {timeB && <span className={`text-xs font-mono tabular-nums ${timeB < timeA ? "text-emerald-400" : "text-zinc-500"}`}>{timeB}s</span>}
        </div>
      </div>

      {/* Chat Panels */}
      <div className="flex-1 grid grid-cols-2 gap-4 min-h-0 mb-4">
        <ChatPanel label="Model A" modelName={modelA} messages={messagesA} loading={loadingA}
          color="from-indigo-500 to-purple-600" emptyIcon="🅰️" />
        <ChatPanel label="Model B" modelName={modelB} messages={messagesB} loading={loadingB}
          color="from-emerald-500 to-teal-600" emptyIcon="🅱️" />
      </div>

      {/* Shared Input */}
      <form onSubmit={handleSend} className="flex gap-3 flex-shrink-0">
        <div className="flex-1 relative">
          <input ref={inputRef} type="text" value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={hasModels ? "Type a message to send to both models..." : "No models available"}
            disabled={loadingA || loadingB || !hasModels}
            className="input-field !py-3.5 !pr-14" autoFocus />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06] text-[10px] text-zinc-600 font-mono">
            ↵
          </kbd>
        </div>
        <button type="submit" disabled={loadingA || loadingB || !input.trim() || !modelA || !modelB}
          className="btn-primary !px-5 !py-3.5 flex items-center gap-2">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
          </svg>
          Send to Both
        </button>
      </form>
    </div>
  );
}
