"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { categoryStyle } from "@/lib/categories";

type Venue = { id: string; name: string; venue_type: string; area: string | null; website_url: string | null; source_url: string; entry_age_policy: string };
const PAGE = 30;

export default function Places({ adult, under18, onAdult }: { adult: boolean; under18: boolean; onAdult: () => void }) {
  const [venues, setVenues] = useState<Venue[]>([]);
  const [total, setTotal] = useState(0);
  const [type, setType] = useState("All");
  const [area, setArea] = useState("All areas");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let current = true;
    if (!supabase) { setStatus("failed"); return; }
    let query = supabase.from("venues").select("id,name,venue_type,area,website_url,source_url,entry_age_policy", { count: "exact" });
    // Under-18s only see sports venues.
    if (!adult) query = query.eq("venue_type", "Sports");
    else if (type !== "All") query = query.eq("venue_type", type);
    if (area !== "All areas") query = query.eq("area", area);
    if (search.trim()) query = query.ilike("name", `%${search.trim().replace(/[%_\\]/g, "")}%`);
    query.order("name").order("id").range(0, limit - 1).then(({ data, count, error }) => {
      if (!current) return;
      if (error) { setStatus("failed"); return; }
      setVenues(data as Venue[]); setTotal(count ?? 0); setStatus("ready");
    });
    return () => { current = false; };
  }, [adult, type, area, search, limit]);

  const change = (set: (v: string) => void) => (e: { target: { value: string } }) => { set(e.target.value); setLimit(PAGE); };

  return <>
    <section className="filters">
      <div className="filter-row">
        <label><span>Search</span><input value={search} onChange={change(setSearch)} placeholder="Name of a place" /></label>
        {adult && <label><span>Type</span><select value={type} onChange={change(setType)}>{["All", "Nightclub", "Bar", "Pub", "Sports"].map((t) => <option key={t}>{t}</option>)}</select></label>}
        <label><span>Area</span><select value={area} onChange={change(setArea)}>{["All areas", "Central London", "North London", "South London", "East London", "West London", "Greater London"].map((a) => <option key={a}>{a}</option>)}</select></label>
      </div>
    </section>
    <section className="events-section">
      <div className="section-heading"><h2>Places to go</h2><span className="result-count">{total} places</span></div>
      {status === "loading" ? <div className="empty">Loading places…</div>
        : status === "failed" ? <div className="empty">Places couldn’t load.</div>
        : venues.length === 0 ? <div className="empty"><b>No places found</b></div>
        : <div className="event-grid">{venues.map((v) => {
            const style = categoryStyle(v.venue_type === "Sports" ? "Sports" : "Nightlife");
            return <article className="event-card" key={v.id}>
              <div className="stub-row">
                <div className="stub" style={{ background: style.color, color: style.ink }}><style.Icon size={28}/></div>
                <div className="event-content">
                  <h3>{v.name}</h3>
                  <div className="event-meta">{v.venue_type} · {v.area}</div>
                  <div className="event-facts"><span>{v.entry_age_policy}</span></div>
                </div>
              </div>
              <div className="card-actions"><a className="ticket-btn" href={v.website_url || v.source_url} target="_blank" rel="noreferrer">{v.website_url ? "Website" : "Map listing"}</a></div>
            </article>;
          })}</div>}
      {!adult && !under18 && <p>Clubs, bars and pubs are for over-18s. <button className="clear-filters" onClick={onAdult}>I’m 18 or over</button></p>}
      {venues.length < total && <button className="clear-filters" onClick={() => setLimit(limit + PAGE)}>Show more</button>}
      <p><small>Some place data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>. Check opening times and entry rules before you go.</small></p>
    </section>
  </>;
}
