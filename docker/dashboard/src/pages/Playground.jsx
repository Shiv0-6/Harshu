import { useState, useEffect, useRef } from "react";
import { api } from "../api";

export default function Playground() {
  const [models, setModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [temperature, setTemperature] = useState(0.7);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    api.listModels().then((data) => {
      const list = data.models || [];
      setModels(list);
      if (list.length > 0) setSelectedModel(list[0].name);
    });
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend(e) {
    e.preventDefault();
    if (!input.trim() || !selectedModel || loading) return;

    const userMsg = { role: "user", content: input.trim() };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await api.chatCompletion({ model: selectedModel, messages: updatedMessages, temperature });
      const assistantMsg = res.choices?.[0]?.message;
      if (assistantMsg) setMessages((prev) => [...prev, assistantMsg]);
    } catch (e) {
      setMessages((prev) => [...prev, { role: "assistant", content: `Error: ${e.message}` }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0 mb-5">
        <div>
          <h2 className="text-2xl font-bold text-zinc-100">Playground</h2>
          <p className="text-sm text-zinc-500 mt-1">Test chat completions with your models</p>
        </div>
        <button
          onClick={() => setMessages([])}
          className="btn-secondary !text-xs"
        >
          <span className="flex items-center gap-1.5">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182" />
            </svg>
            New Chat
          </span>
        </button>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-5 flex-shrink-0 card p-4 mb-4">
        <div className="flex items-center gap-2.5">
          <label className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Model</label>
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-sm text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer"
          >
            {models.length === 0 && <option value="">No models</option>}
            {models.map((m) => (
              <option key={m.name} value={m.name}>{m.name}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2.5">
          <label className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Temp</label>
          <input
            type="range" min="0" max="2" step="0.1"
            value={temperature}
            onChange={(e) => setTemperature(parseFloat(e.target.value))}
            className="w-20 accent-indigo-500 cursor-pointer"
          />
          <span className="text-xs text-zinc-400 font-mono w-7 text-right tabular-nums">{temperature}</span>
        </div>
        {messages.length > 0 && (
          <div className="ml-auto text-[11px] text-zinc-600">
            {messages.filter(m => m.role === "user").length} message{messages.filter(m => m.role === "user").length !== 1 ? 's' : ''}
          </div>
        )}
      </div>

      {/* Chat */}
      <div className="flex-1 overflow-y-auto card p-5 space-y-4 mb-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/10 flex items-center justify-center mb-4">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-6 h-6 text-indigo-400">
                <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
              </svg>
            </div>
            <p className="text-sm text-zinc-400 font-medium">
              {models.length > 0 ? "Send a message to start" : "No models available"}
            </p>
            <p className="text-xs text-zinc-600 mt-1">
              {models.length > 0 ? `Chatting with ${selectedModel}` : "Pull a model from the Models page first"}
            </p>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} slide-up`}>
            <div className={`max-w-[75%] ${msg.role === "user" ? "" : "flex items-start gap-3"}`}>
              {msg.role === "assistant" && (
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-lg shadow-indigo-500/20">
                  <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5 text-white">
                    <path d="M13 10V3L4 14h7v7l9-11h-7z" fill="currentColor" />
                  </svg>
                </div>
              )}
              <div className={`rounded-2xl px-4 py-3 ${
                msg.role === "user"
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/10"
                  : "bg-zinc-900 border border-zinc-800/50 text-zinc-200"
              }`}>
                <div className="text-sm whitespace-pre-wrap break-words leading-relaxed">{msg.content}</div>
              </div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start slide-up">
            <div className="flex items-start gap-3">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0 shadow-lg shadow-indigo-500/20">
                <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5 text-white">
                  <path d="M13 10V3L4 14h7v7l9-11h-7z" fill="currentColor" />
                </svg>
              </div>
              <div className="bg-zinc-900 border border-zinc-800/50 rounded-2xl px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="flex gap-3 flex-shrink-0">
        <div className="flex-1 relative">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={models.length > 0 ? "Type a message..." : "No models available"}
            disabled={loading || models.length === 0}
            className="input-field !pr-12"
            autoFocus
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-zinc-700 font-mono">
            ↵
          </div>
        </div>
        <button
          type="submit"
          disabled={loading || !input.trim() || !selectedModel}
          className="btn-primary !px-5"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
          </svg>
        </button>
      </form>
    </div>
  );
}
