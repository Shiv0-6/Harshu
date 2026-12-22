import { NavLink } from "react-router-dom";
import { useState, useEffect } from "react";
import { api } from "../api";

const NAV = [
  {
    to: "/", label: "Dashboard",
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />,
  },
  {
    to: "/models", label: "Models",
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" />,
  },
  {
    to: "/keys", label: "API Keys",
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />,
  },
  {
    to: "/playground", label: "Playground",
    icon: <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />,
  },
];

function AiOrb({ status }) {
  const isOnline = status === "healthy";
  return (
    <div className="relative w-10 h-10 flex items-center justify-center">
      {/* Outer pulse */}
      {isOnline && (
        <div className="absolute inset-0 rounded-full bg-indigo-500/20 animate-ping" style={{ animationDuration: '3s' }} />
      )}
      {/* Glow ring */}
      <div className={`absolute inset-0 rounded-full ${isOnline ? 'bg-indigo-500/10' : 'bg-zinc-500/10'}`} />
      {/* Core */}
      <div className={`relative w-10 h-10 rounded-full flex items-center justify-center shadow-lg ${
        isOnline
          ? 'bg-gradient-to-br from-indigo-500 to-purple-600 shadow-indigo-500/30'
          : 'bg-gradient-to-br from-zinc-600 to-zinc-700 shadow-zinc-500/10'
      }`}>
        <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-white">
          <path d="M13 10V3L4 14h7v7l9-11h-7z" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}

function NavIcon({ children }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="w-[18px] h-[18px] flex-shrink-0">
      {children}
    </svg>
  );
}

export default function Sidebar() {
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    api.status().then(s => setStatus(s.status || "error")).catch(() => setStatus("error"));
    const interval = setInterval(() => {
      api.status().then(s => setStatus(s.status || "error")).catch(() => setStatus("error"));
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <aside className="w-[260px] flex flex-col min-h-screen border-r border-white/[0.06] glass">
      {/* Logo + Orb */}
      <div className="px-5 py-6 flex items-center gap-3.5">
        <AiOrb status={status} />
        <div>
          <h1 className="text-[15px] font-bold text-zinc-100 tracking-tight">Harshu AI</h1>
          <p className="text-[11px] text-zinc-500 font-medium mt-0.5">
            {status === "healthy" ? "Server Online" : status === "loading" ? "Connecting..." : "Server Offline"}
          </p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 mt-2">
        <p className="text-label px-3 pb-2">Navigation</p>
        <div className="space-y-0.5">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-indigo-500/[0.1] text-indigo-400 border border-indigo-500/[0.15] glow-indigo"
                    : "text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.04] border border-transparent"
                }`
              }
            >
              <NavIcon>{item.icon}</NavIcon>
              {item.label}
            </NavLink>
          ))}
        </div>

        {/* External */}
        <p className="text-label px-3 pt-6 pb-2">External</p>
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="group flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.04] transition-all duration-200"
        >
          <NavIcon>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
          </NavIcon>
          Open WebUI
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-3 h-3 ml-auto opacity-0 group-hover:opacity-40 transition-opacity">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25" />
          </svg>
        </a>
      </nav>

      {/* Footer */}
      <div className="px-5 py-4 mt-auto border-t border-white/[0.04]">
        <div className="flex items-center gap-2">
          <div className={`w-1.5 h-1.5 rounded-full ${status === 'healthy' ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
          <span className="text-[11px] text-zinc-600">v1.0 &middot; Ollama Engine</span>
        </div>
      </div>
    </aside>
  );
}
