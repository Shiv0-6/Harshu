import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

const TASKS = [
  { label: "Write Email", icon: "✉️", prompt: "Write a professional email for me about: " },
  { label: "Make a Plan", icon: "📋", prompt: "Create a step-by-step plan for: " },
  { label: "Summarize", icon: "📝", prompt: "Summarize this for me: " },
  { label: "Brainstorm", icon: "💡", prompt: "Brainstorm ideas for: " },
  { label: "Review & Improve", icon: "✨", prompt: "Review and improve this: " },
  { label: "Explain Simply", icon: "🎓", prompt: "Explain this in simple terms: " },
  { label: "Draft Message", icon: "💬", prompt: "Draft a message to send about: " },
  { label: "Analyze", icon: "🔍", prompt: "Analyze this for me: " },
];

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-1">
      {[0, 1, 2].map(i => (
        <div key={i} className="w-1.5 h-1.5 rounded-full bg-purple-400/80 animate-bounce"
          style={{ animationDelay: `${i * 150}ms`, animationDuration: "1s" }} />
      ))}
    </div>
  );
}

function AssistantAvatar() {
  return (
    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center flex-shrink-0 shadow-lg shadow-purple-500/20">
      <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5 text-white">
        <path d="M13 10V3L4 14h7v7l9-11h-7z" fill="currentColor" />
      </svg>
    </div>
  );
}

function ProfileBadge({ profile }) {
  if (!profile?.name) return null;
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-purple-500/10 border border-purple-500/20 text-xs text-purple-300">
      <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />
      Profile loaded for {profile.name}
    </div>
  );
}

export default function Assistant() {
  const [models, setModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [profile, setProfile] = useState(null);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [memoryContext, setMemoryContext] = useState("");
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const [webSearching, setWebSearching] = useState(false);
  const [webContext, setWebContext] = useState("");
  const [savedMsg, setSavedMsg] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const memTimerRef = useRef(null);

  useEffect(() => {
    Promise.all([
      api.listModels(),
      api.getProfile(),
    ]).then(([modelData, profileData]) => {
      const list = modelData.models || [];
      setModels(list);
      if (list.length > 0) setSelectedModel(list[0].name);
      const { system_prompt, ...prof } = profileData;
      setProfile(prof);
      setSystemPrompt(system_prompt || "");
    }).catch(e => setError(e.message))
      .finally(() => setProfileLoading(false));
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (!input.trim() || input.length < 4) return;
    clearTimeout(memTimerRef.current);
    memTimerRef.current = setTimeout(async () => {
      try {
        const { context } = await api.getMemoryContext(input);
        setMemoryContext(context || "");
      } catch {}
    }, 500);
    return () => clearTimeout(memTimerRef.current);
  }, [input]);

  async function handleSend(e) {
    e?.preventDefault();
    if (!input.trim() || !selectedModel || loading) return;

    const userMsg = { role: "user", content: input.trim(), ts: Date.now() };
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput("");
    setMemoryContext("");
    setWebContext("");
    setLoading(true);
    setError("");

    try {
      // Fetch web search context if enabled
      let liveWebContext = "";
      if (webSearchEnabled) {
        setWebSearching(true);
        try {
          const searchResult = await api.webSearch(userMsg.content, 4, false);
          liveWebContext = searchResult.context || "";
          setWebContext(liveWebContext);
        } catch {}
        setWebSearching(false);
      }

      // Build system message: profile + memory + web
      let sysContent = systemPrompt;
      if (memoryContext) {
        sysContent = sysContent ? `${sysContent}\n\n${memoryContext}` : memoryContext;
      }
      if (liveWebContext) {
        sysContent = sysContent ? `${sysContent}\n\n${liveWebContext}` : liveWebContext;
      }

      const apiMessages = [
        ...(sysContent ? [{ role: "system", content: sysContent }] : []),
        ...updated.map(({ role, content }) => ({ role, content })),
      ];

      const res = await api.chatCompletion({ model: selectedModel, messages: apiMessages, temperature: 0.7 });
      const msg = res.choices?.[0]?.message;
      if (msg) {
        setMessages(prev => [...prev, { ...msg, ts: Date.now() }]);
        // Auto-save to memory
        const toSave = [...updated, { role: msg.role, content: msg.content }];
        api.saveConversation(selectedModel, toSave.map(({ role, content }) => ({ role, content }))).then(() => {
          setSavedMsg(true);
          setTimeout(() => setSavedMsg(false), 2000);
        }).catch(() => {});
      }
    } catch (err) {
      setMessages(prev => [...prev, { role: "assistant", content: `Error: ${err.message}`, ts: Date.now() }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function useTask(task) {
    setInput(task.prompt);
    inputRef.current?.focus();
  }

  function newChat() {
    setMessages([]);
    setMemoryContext("");
    setInput("");
  }

  const hasModels = models.length > 0;
  const hasProfile = profile?.name || profile?.role;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0 mb-4">
        <div>
          <h2 className="text-2xl font-bold text-zinc-100 tracking-tight">
            {profile?.name ? `${profile.name}'s Assistant` : "Personal Assistant"}
          </h2>
          <p className="text-sm text-zinc-500 mt-1">Your AI — knows you, remembers everything</p>
        </div>
        <div className="flex items-center gap-2">
          {savedMsg && (
            <span className="text-xs text-emerald-400 flex items-center gap-1">
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5"><path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" /></svg>
              Saved to memory
            </span>
          )}
          {webSearching && (
            <span className="text-xs text-blue-400 flex items-center gap-1.5">
              <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
              Searching web...
            </span>
          )}
          <ProfileBadge profile={profile} />
          {!hasProfile && (
            <Link to="/profile" className="px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-400 text-xs border border-amber-500/20 hover:bg-amber-500/20 transition-colors">
              Set up Profile →
            </Link>
          )}
          {messages.length > 0 && (
            <button onClick={newChat} className="btn-secondary !text-xs">New Chat</button>
          )}
        </div>
      </div>

      {error && <div className="flex-shrink-0 mb-3 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>}

      {/* Model + Task bar */}
      <div className="flex-shrink-0 card mb-3 p-3 px-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-label">Model</span>
            <select value={selectedModel} onChange={e => setSelectedModel(e.target.value)}
              className="px-3 py-1.5 bg-white/[0.03] border border-white/[0.08] rounded-lg text-sm text-zinc-200 focus:outline-none cursor-pointer">
              {!hasModels && <option value="">No models</option>}
              {models.map(m => <option key={m.name} value={m.name}>{m.name}</option>)}
            </select>
          </div>
          {/* Web Search toggle */}
          <button
            type="button"
            onClick={() => setWebSearchEnabled(!webSearchEnabled)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border flex-shrink-0 ${
              webSearchEnabled
                ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
                : "bg-white/[0.03] text-zinc-500 border-white/[0.06] hover:text-zinc-300"
            }`}
            title="Search the web before every answer"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
              <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z" clipRule="evenodd" />
            </svg>
            Web {webSearchEnabled ? "On" : "Off"}
          </button>
          <div className="flex items-center gap-1.5 flex-wrap">
            {TASKS.map(task => (
              <button
                key={task.label}
                type="button"
                onClick={() => useTask(task)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06] text-xs text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06] hover:border-purple-500/20 transition-all"
              >
                <span>{task.icon}</span>
                {task.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto card p-5 space-y-5 mb-3">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            {profileLoading ? (
              <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500/10 to-indigo-500/10 border border-purple-500/10 flex items-center justify-center mb-5 animate-float">
                  <svg viewBox="0 0 24 24" fill="none" className="w-7 h-7 text-purple-400">
                    <path d="M13 10V3L4 14h7v7l9-11h-7z" fill="currentColor" />
                  </svg>
                </div>
                <p className="text-sm font-medium text-zinc-300">
                  {hasProfile
                    ? `Ready to help, ${profile.name || "you"}`
                    : "Your personal assistant"}
                </p>
                <p className="text-xs text-zinc-600 mt-1.5 max-w-sm">
                  {hasProfile
                    ? `I know your profile and remember our past conversations. Use a task shortcut above or just type naturally.`
                    : "Set up your profile so I can know who you are and help you better."}
                </p>
                {!hasProfile && (
                  <Link to="/profile" className="mt-4 px-4 py-2 rounded-lg bg-purple-600 text-white text-sm font-medium hover:bg-purple-500 transition-colors">
                    Set Up Profile →
                  </Link>
                )}
                {hasProfile && (
                  <div className="mt-6 grid grid-cols-2 gap-2 max-w-xs">
                    {TASKS.slice(0, 4).map(task => (
                      <button key={task.label} onClick={() => useTask(task)}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.05] text-xs text-zinc-400 hover:text-zinc-200 hover:border-purple-500/20 transition-all">
                        <span>{task.icon}</span>{task.label}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} slide-up`}>
            {msg.role === "assistant" && <AssistantAvatar />}
            <div className={`max-w-[75%] ${msg.role === "assistant" ? "ml-3" : ""}`}>
              <div className={`rounded-2xl px-4 py-3 ${
                msg.role === "user"
                  ? "bg-gradient-to-br from-purple-600 to-indigo-700 text-white shadow-lg shadow-purple-500/15"
                  : "bg-white/[0.03] border border-white/[0.06] text-zinc-200"
              }`}>
                <div className="text-sm whitespace-pre-wrap break-words leading-relaxed">{msg.content}</div>
              </div>
              <p className={`text-[10px] mt-1.5 ${msg.role === "user" ? "text-right" : ""} text-zinc-700`}>
                {new Date(msg.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </p>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start slide-up">
            <AssistantAvatar />
            <div className="ml-3 bg-white/[0.03] border border-white/[0.06] rounded-2xl px-4 py-3">
              <TypingIndicator />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Web context indicator */}
      {webContext && (
        <div className="flex-shrink-0 mb-1 px-3.5 py-2.5 rounded-xl bg-blue-500/[0.06] border border-blue-500/20 text-xs text-blue-300 flex items-center gap-2">
          <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 flex-shrink-0">
            <path fillRule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z" clipRule="evenodd" />
          </svg>
          <span className="line-clamp-1 opacity-75">Web results injected as context</span>
        </div>
      )}

      {/* Memory context preview */}
      {memoryContext && (
        <div className="flex-shrink-0 mb-2 px-3.5 py-2.5 rounded-xl bg-purple-500/[0.06] border border-purple-500/20 text-xs text-purple-300 flex items-center gap-2">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-3.5 h-3.5 flex-shrink-0">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
          </svg>
          <span className="line-clamp-1 opacity-70">Memory active — found relevant past context</span>
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSend} className="flex gap-3 flex-shrink-0">
        <div className="flex-1 relative">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={hasModels ? (hasProfile ? `Ask me anything, ${profile?.name || ""}...` : "Type a message...") : "No models available"}
            disabled={loading || !hasModels}
            className="input-field !py-3.5 !pr-14"
            autoFocus
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06] text-[10px] text-zinc-600 font-mono">↵</kbd>
        </div>
        <button type="submit" disabled={loading || !input.trim() || !selectedModel}
          className="px-5 py-3.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white hover:from-purple-500 hover:to-indigo-500 disabled:opacity-40 transition-all flex items-center gap-2 font-medium text-sm shadow-lg shadow-purple-500/20">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
          </svg>
          Send
        </button>
      </form>
    </div>
  );
}
