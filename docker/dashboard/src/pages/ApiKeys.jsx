import { useState, useEffect, useCallback } from "react";
import { api } from "../api";

export default function ApiKeys() {
  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newKeyName, setNewKeyName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createdKey, setCreatedKey] = useState(null);
  const [copied, setCopied] = useState(false);

  const loadKeys = useCallback(async () => {
    try {
      const data = await api.listKeys();
      setKeys(data.keys || []);
    } catch {
      // handled by api client
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadKeys(); }, [loadKeys]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!newKeyName.trim()) return;

    setCreating(true);
    try {
      const data = await api.createKey(newKeyName.trim());
      setCreatedKey(data.api_key);
      setNewKeyName("");
      await loadKeys();
    } catch {
      // handled by api client
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(keyPrefix) {
    if (!confirm(`Revoke key ${keyPrefix}? It will no longer work for API access.`)) return;
    try {
      await api.revokeKey(keyPrefix);
      await loadKeys();
    } catch {
      // handled by api client
    }
  }

  function copyKey() {
    navigator.clipboard.writeText(createdKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">API Keys</h2>
        <p className="text-gray-500 text-sm mt-1">Create and manage keys for API access</p>
      </div>

      {/* Created key banner */}
      {createdKey && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-5">
          <p className="text-sm text-green-400 font-medium mb-2">New API key created — copy it now, it won't be shown again!</p>
          <div className="flex items-center gap-3">
            <code className="flex-1 px-4 py-2.5 bg-gray-900 rounded-lg text-sm font-mono text-green-300 overflow-x-auto">
              {createdKey}
            </code>
            <button
              onClick={copyKey}
              className="px-4 py-2.5 bg-green-600 hover:bg-green-700 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
        </div>
      )}

      {/* Create key */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
        <h3 className="font-semibold mb-3">Create New Key</h3>
        <form onSubmit={handleCreate} className="flex gap-3">
          <input
            type="text"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            placeholder="Key name (e.g. my-python-app, postman-testing)"
            className="flex-1 px-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={creating}
          />
          <button
            type="submit"
            disabled={creating || !newKeyName.trim()}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:text-gray-500 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
          >
            {creating ? "Creating..." : "Create Key"}
          </button>
        </form>
      </div>

      {/* Keys list */}
      <div className="bg-gray-900 rounded-xl border border-gray-800">
        <div className="p-5 border-b border-gray-800">
          <h3 className="font-semibold">Your Keys ({keys.length})</h3>
        </div>
        {keys.length === 0 ? (
          <div className="p-8 text-center text-gray-500 text-sm">
            No API keys created yet. The MASTER_API_KEY from .env always works.
          </div>
        ) : (
          <div className="divide-y divide-gray-800">
            {keys.map((k, i) => (
              <div key={i} className="flex items-center justify-between px-5 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-sm">{k.name}</p>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                      k.active
                        ? "bg-green-500/20 text-green-400 border border-green-500/30"
                        : "bg-red-500/20 text-red-400 border border-red-500/30"
                    }`}>
                      {k.active ? "Active" : "Revoked"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-1">
                    <code className="text-xs text-gray-500 font-mono">{k.key_prefix}</code>
                    <span className="text-xs text-gray-600">•</span>
                    <span className="text-xs text-gray-500">
                      Created {new Date(k.created).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                {k.active && (
                  <button
                    onClick={() => handleRevoke(k.key_prefix.replace("...", ""))}
                    className="px-3 py-1.5 text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/30 rounded-md text-xs font-medium transition-colors"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Usage guide */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
        <h3 className="font-semibold mb-3">Usage</h3>
        <p className="text-sm text-gray-400 mb-3">Use your API key in the Authorization header:</p>
        <pre className="px-4 py-3 bg-gray-800 rounded-lg text-sm font-mono text-gray-300 overflow-x-auto">
{`curl https://YOUR_SERVER/api/v1/chat/completions \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"llama3.2","messages":[{"role":"user","content":"Hello!"}]}'`}
        </pre>
      </div>
    </div>
  );
}
