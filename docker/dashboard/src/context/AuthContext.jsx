import { createContext, useContext, useState, useEffect } from "react";

const AuthContext = createContext(null);

const SESSION_KEY = "harshu_session";

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => {
    try {
      const stored = localStorage.getItem(SESSION_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  function login(token, username) {
    const s = { token, username };
    localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    localStorage.setItem("api_key", token);
    setSession(s);
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem("api_key");
    setSession(null);
  }

  return (
    <AuthContext.Provider value={{ session, login, logout, isLoggedIn: !!session }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
