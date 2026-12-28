"use client";
import { useEffect, useState } from "react";

type S = { id: string; url: string; category: string; enabled: boolean; last_result: string | null };

export default function WebSources({ secret }: { secret: string }) {
  const [sources, setSources] = useState<S[]>([]);
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState("Music");
  const [age, setAge] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const headers = { "Content-Type": "application/json", "x-admin-secret": secret };

  async function load() { const r = await fetch(`/api/admin/sources?q=${encodeURIComponent(search)}`, { headers }); if (r.ok) setSources(await r.json()); }
  useEffect(() => { load(); }, [search]);
  async function send(path: string, method: string, body: object) {
    setBusy(true); setMessage("Working…");
    try {
      const r = await fetch(path, { method, headers, body: JSON.stringify(body) });
      const result = await r.json();
      setMessage(r.ok ? result.message ?? "Saved." : result.error);
      if (r.ok && method === "POST" && path.endsWith("sources")) setUrl("");
    } catch { setMessage("That took too long or failed. Try again."); }
    setBusy(false); load();
  }

  return <section className="admin-panel">
    <h2>Event websites and places</h2>
    <p>Add the “What’s on” page of a venue or organiser. Check that their terms allow it.</p>
    <form className="admin-form" onSubmit={(e) => { e.preventDefault(); send("/api/admin/sources", "POST", { url, category, age_min: age }); }}>
      <label className="wide">Page address<input type="url" required value={url} onChange={(e) => setUrl(e.target.value)} /></label>
      <label>Category<select value={category} onChange={(e) => setCategory(e.target.value)}>{["Music", "Arts & Theatre", "Sports", "Comedy", "Nightlife", "Community", "Other"].map((c) => <option key={c}>{c}</option>)}</select></label>
      <label>Minimum age for this site<select value={age} onChange={(e) => setAge(e.target.value)}><option value="">Not set</option><option value="16">16+</option><option value="18">18+</option></select></label>
      <button className="wide" disabled={busy}>Add website</button>
    </form>
    <button disabled={busy} onClick={() => send("/api/admin/run", "POST", { job: "web" })}>Import events now</button>{" "}
    <button disabled={busy} onClick={() => send("/api/admin/run", "POST", { job: "places" })}>Import clubs, bars and pubs now</button>
    {message && <p className="admin-message">{message}</p>}
    <label>Find a website<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Part of the address" /></label>
    {sources.map((s) => <div className="admin-event" key={s.id}>
      <span><b>{s.url}</b><small>{s.category} · {s.last_result ?? "Not read yet"}</small></span>
      <button disabled={busy} onClick={() => send("/api/admin/sources", "PATCH", { id: s.id, enabled: !s.enabled })}>{s.enabled ? "Turn off" : "Turn on"}</button>
    </div>)}
  </section>;
}
