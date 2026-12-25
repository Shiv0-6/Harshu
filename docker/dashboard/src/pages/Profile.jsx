import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

const STYLES = ["casual", "professional", "technical", "friendly", "direct"];
const LENGTHS = [
  { value: "short", label: "Short — quick answers only" },
  { value: "balanced", label: "Balanced — normal length" },
  { value: "long", label: "Detailed — thorough explanations" },
];

function Section({ title, desc, children }) {
  return (
    <div className="glass rounded-2xl p-6 space-y-4">
      <div>
        <h2 className="text-sm font-semibold text-zinc-200">{title}</h2>
        {desc && <p className="text-xs text-zinc-500 mt-0.5">{desc}</p>}
      </div>
      {children}
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-zinc-300 mb-1.5">{label}</label>
      {hint && <p className="text-xs text-zinc-500 mb-1.5">{hint}</p>}
      {children}
    </div>
  );
}

function TagInput({ values, onChange, placeholder }) {
  const [input, setInput] = useState("");

  function add() {
    const v = input.trim();
    if (v && !values.includes(v)) onChange([...values, v]);
    setInput("");
  }

  function remove(i) {
    onChange(values.filter((_, idx) => idx !== i));
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder={placeholder}
          className="flex-1 rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
        />
        <button type="button" onClick={add} className="px-3 py-2 rounded-lg bg-indigo-500/15 text-indigo-400 text-sm hover:bg-indigo-500/25 transition-colors">Add</button>
      </div>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {values.map((v, i) => (
            <span key={i} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.06] text-xs text-zinc-300">
              {v}
              <button type="button" onClick={() => remove(i)} className="text-zinc-600 hover:text-red-400 transition-colors">×</button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function PersonList({ people, onChange }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");

  function add() {
    if (!name.trim()) return;
    onChange([...people, { name: name.trim(), role: role.trim() }]);
    setName(""); setRole("");
  }

  function remove(i) { onChange(people.filter((_, idx) => idx !== i)); }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} placeholder="Name (e.g. Ravi)" className="rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40" />
        <div className="flex gap-2">
          <input value={role} onChange={e => setRole(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} placeholder="Role (e.g. my manager)" className="flex-1 rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40" />
          <button type="button" onClick={add} className="px-3 py-2 rounded-lg bg-indigo-500/15 text-indigo-400 text-sm hover:bg-indigo-500/25 transition-colors">Add</button>
        </div>
      </div>
      {people.length > 0 && (
        <div className="space-y-1.5">
          {people.map((p, i) => (
            <div key={i} className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.04]">
              <div>
                <span className="text-sm text-zinc-200">{p.name}</span>
                {p.role && <span className="text-xs text-zinc-500 ml-2">— {p.role}</span>}
              </div>
              <button type="button" onClick={() => remove(i)} className="text-zinc-600 hover:text-red-400 transition-colors text-xs">Remove</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProjectList({ projects, onChange }) {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");

  function add() {
    if (!name.trim()) return;
    onChange([...projects, { name: name.trim(), desc: desc.trim() }]);
    setName(""); setDesc("");
  }

  function remove(i) { onChange(projects.filter((_, idx) => idx !== i)); }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} placeholder="Project name" className="rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40" />
        <div className="flex gap-2">
          <input value={desc} onChange={e => setDesc(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} placeholder="Brief description" className="flex-1 rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40" />
          <button type="button" onClick={add} className="px-3 py-2 rounded-lg bg-indigo-500/15 text-indigo-400 text-sm hover:bg-indigo-500/25 transition-colors">Add</button>
        </div>
      </div>
      {projects.length > 0 && (
        <div className="space-y-1.5">
          {projects.map((p, i) => (
            <div key={i} className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.04]">
              <div>
                <span className="text-sm text-zinc-200">{p.name}</span>
                {p.desc && <span className="text-xs text-zinc-500 ml-2">— {p.desc}</span>}
              </div>
              <button type="button" onClick={() => remove(i)} className="text-zinc-600 hover:text-red-400 transition-colors text-xs">Remove</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Profile() {
  const [form, setForm] = useState({
    name: "", role: "", bio: "",
    goals: [], projects: [], people: [], interests: [],
    communication_style: "casual", response_length: "balanced",
    important_facts: "", custom_instructions: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [preview, setPreview] = useState("");

  useEffect(() => {
    api.getProfile()
      .then(data => {
        const { system_prompt, ...profile } = data;
        setForm(f => ({ ...f, ...profile }));
        setPreview(system_prompt || "");
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (success) { const t = setTimeout(() => setSuccess(""), 3000); return () => clearTimeout(t); }
  }, [success]);

  function update(field, value) {
    setForm(f => ({ ...f, [field]: value }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true); setError("");
    try {
      const data = await api.saveProfile(form);
      setPreview(data.system_prompt || "");
      setSuccess("Profile saved!");
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  async function handleGenerateTraining() {
    setGenerating(true); setError("");
    try {
      const result = await api.generateProfileTraining("my-profile-training");
      setSuccess(`Generated ${result.entries} training entries → dataset "${result.dataset_name}" ready. Go to Fine-Tune to train!`);
    } catch (e) { setError(e.message); }
    finally { setGenerating(false); }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 rounded bg-white/[0.04] animate-pulse" />
        {[0,1,2].map(i => <div key={i} className="h-40 rounded-2xl bg-white/[0.03] animate-pulse" />)}
      </div>
    );
  }

  const profileComplete = form.name && form.role;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-100">My Profile</h1>
          <p className="text-sm text-zinc-400 mt-1">Everything here is injected into every assistant conversation automatically</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/assistant" className="px-4 py-2 rounded-lg bg-purple-600/80 text-white text-sm font-medium hover:bg-purple-500 transition-colors flex items-center gap-1.5">
            <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
              <path d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            Open Assistant
          </Link>
          <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-50 transition-colors">
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>}
      {success && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm flex items-start gap-2">
          <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 mt-0.5 flex-shrink-0"><path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" /></svg>
          {success}
        </div>
      )}

      {/* Basic Info */}
      <Section title="Basic Information" desc="Who you are">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Your Name">
            <input value={form.name} onChange={e => update("name", e.target.value)} placeholder="e.g. Harsh" className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40" />
          </Field>
          <Field label="Your Role / Job">
            <input value={form.role} onChange={e => update("role", e.target.value)} placeholder="e.g. Software Engineer, Entrepreneur" className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40" />
          </Field>
        </div>
        <Field label="Background / Bio" hint="A brief description the AI will always know about you">
          <textarea value={form.bio} onChange={e => update("bio", e.target.value)} rows={3} placeholder="e.g. I'm building an AI platform, based in India, work in tech..." className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/40" />
        </Field>
      </Section>

      {/* Goals & Projects */}
      <Section title="Goals & Projects" desc="What you're working towards right now">
        <Field label="Current Goals" hint="Press Enter or click Add after each goal">
          <TagInput values={form.goals} onChange={v => update("goals", v)} placeholder="e.g. Launch AI platform by Q1" />
        </Field>
        <Field label="Active Projects" hint="Projects you want the assistant to know about">
          <ProjectList projects={form.projects} onChange={v => update("projects", v)} />
        </Field>
      </Section>

      {/* People */}
      <Section title="Key People" desc="People in your life the assistant should know about">
        <PersonList people={form.people} onChange={v => update("people", v)} />
      </Section>

      {/* Interests */}
      <Section title="Interests" desc="Topics you care about">
        <TagInput values={form.interests} onChange={v => update("interests", v)} placeholder="e.g. AI, startups, cricket" />
      </Section>

      {/* Communication Style */}
      <Section title="How You Like Responses" desc="Shapes how the assistant talks to you">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Field label="Communication Style">
            <div className="flex flex-wrap gap-2">
              {STYLES.map(s => (
                <button
                  key={s} type="button"
                  onClick={() => update("communication_style", s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-all border ${
                    form.communication_style === s
                      ? "bg-indigo-500/15 text-indigo-400 border-indigo-500/30"
                      : "bg-white/[0.03] text-zinc-500 border-white/[0.06] hover:text-zinc-300"
                  }`}
                >{s}</button>
              ))}
            </div>
          </Field>
          <Field label="Response Length">
            <div className="space-y-2">
              {LENGTHS.map(l => (
                <label key={l.value} className="flex items-center gap-2.5 cursor-pointer">
                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${
                    form.response_length === l.value ? "border-indigo-500 bg-indigo-500" : "border-zinc-600"
                  }`} onClick={() => update("response_length", l.value)}>
                    {form.response_length === l.value && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </div>
                  <span className="text-sm text-zinc-300">{l.label}</span>
                </label>
              ))}
            </div>
          </Field>
        </div>
      </Section>

      {/* Important Facts */}
      <Section title="Important Facts & Custom Instructions" desc="Anything else the assistant should always know or do">
        <Field label="Important Facts" hint="Specific things that are important to you">
          <textarea value={form.important_facts} onChange={e => update("important_facts", e.target.value)} rows={3} placeholder="e.g. I prefer metric units. My timezone is IST. I'm vegetarian." className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/40" />
        </Field>
        <Field label="Custom Instructions" hint="Rules or behaviors you want the assistant to always follow">
          <textarea value={form.custom_instructions} onChange={e => update("custom_instructions", e.target.value)} rows={3} placeholder="e.g. Always give me options, not just one answer. Never be sycophantic." className="w-full rounded-lg bg-white/[0.04] border border-white/[0.06] px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/40" />
        </Field>
      </Section>

      {/* System Prompt Preview */}
      {preview && (
        <Section title="Generated System Prompt Preview" desc="This is what gets injected into every conversation">
          <pre className="text-xs font-mono text-zinc-400 whitespace-pre-wrap bg-black/20 p-4 rounded-xl max-h-48 overflow-auto leading-relaxed">{preview}</pre>
        </Section>
      )}

      {/* Train on Profile */}
      <div className="glass rounded-2xl p-6 border border-emerald-500/20">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-200">Bake Into the Model</h2>
            <p className="text-xs text-zinc-500 mt-1">Generate training data from your profile → fine-tune the model → it permanently knows you</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleGenerateTraining}
              disabled={!profileComplete || generating}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-500 disabled:opacity-40 transition-colors flex items-center gap-1.5"
            >
              {generating ? "Generating..." : (
                <>
                  <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                    <path fillRule="evenodd" d="M15.312 11.424a5.5 5.5 0 01-9.201 2.466l-.312-.311h2.433a.75.75 0 000-1.5H3.989a.75.75 0 00-.75.75v4.242a.75.75 0 001.5 0v-2.43l.31.31a7 7 0 0011.712-3.138.75.75 0 00-1.449-.39zm1.23-3.723a.75.75 0 00.219-.53V2.929a.75.75 0 00-1.5 0V5.36l-.31-.31A7 7 0 003.239 8.188a.75.75 0 101.448.389A5.5 5.5 0 0113.89 6.11l.311.31h-2.432a.75.75 0 000 1.5h4.243a.75.75 0 00.53-.219z" clipRule="evenodd" />
                  </svg>
                  Generate Training Data
                </>
              )}
            </button>
            <Link to="/finetune" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 transition-colors">
              Go Fine-tune →
            </Link>
          </div>
        </div>
        {!profileComplete && (
          <p className="text-xs text-amber-400 mt-3">Fill in your name and role first to enable training data generation.</p>
        )}
      </div>

      {/* Save Button Bottom */}
      <div className="flex justify-end">
        <button type="submit" disabled={saving} className="px-6 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-50 transition-colors">
          {saving ? "Saving..." : "Save Profile"}
        </button>
      </div>
    </form>
  );
}
