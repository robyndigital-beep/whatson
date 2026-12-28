"use client";

import { useEffect, useMemo, useState } from "react";
import { Bookmark, CalendarDays, Check, ChevronDown, Compass, Flame, MapPin, Moon, Search, Sun, Ticket, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import Places from "@/components/Places";

type EventItem = {
  id: string; name: string; description: string | null; start_at: string;
  area: string | null; venue: string | null; price_min: number | null;
  price_max: number | null; currency: string | null; age_min: number | null;
  age_label: string | null; ticket_url: string | null; category: string | null;
  image_url: string | null; going_count: number; is_free: boolean;
};

const categories = ["All", "Music", "Arts & Theatre", "Sports", "Comedy", "Nightlife", "Community", "Other"];
const areas = ["All areas", "Central London", "North London", "South London", "East London", "West London", "Greater London"];

function money(event: EventItem) {
  if (event.is_free || event.price_min === 0) return "Free";
  if (event.price_min == null) return "Price TBC";
  const fmt = (n: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: event.currency || "GBP", maximumFractionDigits: 0 }).format(n);
  if (event.price_max != null && event.price_max !== event.price_min) return `${fmt(event.price_min)}–${fmt(event.price_max)}`;
  return `From ${fmt(event.price_min)}`;
}
function dateLabel(value: string) {
  const d = new Date(value);
  return { day: d.toLocaleDateString("en-GB", { weekday: "short" }), date: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), time: d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) };
}
function deviceId() {
  let id = localStorage.getItem("wo_device");
  if (!id) { id = crypto.randomUUID(); localStorage.setItem("wo_device", id); }
  return id;
}

export default function EventsApp() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [tab, setTab] = useState<"home" | "popular" | "saved" | "places">("home");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [area, setArea] = useState("All areas");
  const [date, setDate] = useState("");
  const [freeOnly, setFreeOnly] = useState(false);
  const [age, setAge] = useState("under18");
  const [saved, setSaved] = useState<string[]>([]);
  const [going, setGoing] = useState<string[]>([]);
  const [dark, setDark] = useState(true);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    if (!supabase) {
      setEvents([]);
      setLoading(false);
      return;
    }
    // Supabase returns at most 1,000 rows per request, so read in pages.
    const all: EventItem[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("event_public").select("*").order("start_at", { ascending: true }).order("id").range(from, from + 999);
      if (error || !data) break;
      all.push(...(data as EventItem[]));
      if (data.length < 1000) break;
    }
    setEvents(all);
    setLoading(false);
  }
  useEffect(() => {
    setSaved(JSON.parse(localStorage.getItem("wo_saved") || "[]"));
    setGoing(JSON.parse(localStorage.getItem("wo_going") || "[]"));
    setDark(localStorage.getItem("wo_dark") !== "false");
    load();
  }, []);
  function toggleSaved(id: string) {
    const next = saved.includes(id) ? saved.filter(x => x !== id) : [...saved, id];
    setSaved(next); localStorage.setItem("wo_saved", JSON.stringify(next));
  }
  async function toggleGoing(id: string) {
    const device = deviceId();
    const wasGoing = going.includes(id);
    // Server enforces one vote per device/event using a unique database constraint.
    const response = await fetch("/api/going", {
      method: wasGoing ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId: id, deviceId: device })
    });
    if (response.ok) {
      const next = wasGoing ? going.filter(x => x !== id) : [...going, id];
      setGoing(next); localStorage.setItem("wo_going", JSON.stringify(next)); load();
    }
  }
  function toggleDark() {
    const next = !dark; setDark(next); localStorage.setItem("wo_dark", String(next));
  }

  const visible = useMemo(() => events.filter(e => {
    const haystack = `${e.name} ${e.area || ""} ${e.venue || ""} ${e.category || ""}`.toLowerCase();
    if (query && !haystack.includes(query.toLowerCase())) return false;
    if (category !== "All" && e.category !== category) return false;
    if (area !== "All areas" && e.area !== area) return false;
    if (date && !e.start_at.startsWith(date)) return false;
    if (freeOnly && !e.is_free) return false;
    // Unknown age limits are excluded from age-specific views: never imply
    // that an event is suitable for under-18s when the organiser has not said.
    // By default, 18+ and Nightlife listings stay hidden until the visitor opts in.
    if (age === "under18" && ((e.age_min ?? 0) >= 18 || e.category === "Nightlife")) return false;
    if (age === "16" && (e.age_min == null || e.age_min > 16)) return false;
    return true;
  }).filter(e => tab !== "saved" || saved.includes(e.id))
    .sort((a,b) => tab === "popular" ? b.going_count - a.going_count : new Date(a.start_at).getTime() - new Date(b.start_at).getTime()), [events, query, category, area, date, freeOnly, age, tab, saved]);

  return <main className={dark ? "app dark" : "app"}>
    <header className="topbar">
      <a className="brand" href="/"><span className="brand-mark">W</span><span>WHAT'S ON<span className="brand-dot">?</span><small>LONDON · AGES 16–25</small></span></a>
      <button className="icon-btn" onClick={toggleDark} aria-label="Toggle dark mode">{dark ? <Sun size={19}/> : <Moon size={19}/>}</button>
    </header>
    <section className="hero">
      <div className="eyebrow"><span className="live-dot"/> YOUR CITY, YOUR PLANS</div>
      <h1>Make plans.<br/><em>Make memories.</em></h1>
      <p>Good things are happening in London. Find your next one.</p>
      <div className="searchbox"><Search size={19}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search gigs, comedy, exhibitions…"/>{query && <button onClick={()=>setQuery("")}><X size={17}/></button>}</div>
    </section>
    <nav className="tabs">
      <button className={tab==="home"?"active":""} onClick={()=>setTab("home")}><Compass size={17}/> Discover</button>
      <button className={tab==="popular"?"active":""} onClick={()=>setTab("popular")}><Flame size={17}/> Popular</button>
      <button className={tab==="saved"?"active":""} onClick={()=>setTab("saved")}><Bookmark size={17}/> Saved <span className="count">{saved.length}</span></button>
      <button className={tab==="places"?"active":""} onClick={()=>setTab("places")}><MapPin size={17}/> Places</button>
    </nav>
    {tab==="places" ? (age==="any" ? <Places/> :
      <section className="events-section"><div className="empty"><b>Clubs, bars and pubs are for over-18s</b><button className="going-btn" style={{flex:"none",padding:"0 16px"}} onClick={()=>setAge("any")}>I’m 18 or over</button></div></section>) : <>
    <section className="filters">
      <div className="filter-row">
        <label><span>Category</span><select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
        <label><span>Area</span><select value={area} onChange={e=>setArea(e.target.value)}>{areas.map(a=><option key={a}>{a}</option>)}</select></label>
        <label><span>Date</span><input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
        <label><span>Age</span><select value={age} onChange={e=>setAge(e.target.value)}><option value="under18">Hide 18+</option><option value="16">Confirmed 16+ only</option><option value="any">I&apos;m 18+: show all</option></select></label>
      </div>
      <button className={`free-toggle ${freeOnly?"selected":""}`} onClick={()=>setFreeOnly(!freeOnly)}><span className="checkbox">{freeOnly?<Check size={13}/>:null}</span> Free events only</button>
      <button className="clear-filters" onClick={()=>{setQuery("");setCategory("All");setArea("All areas");setDate("");setAge("under18");setFreeOnly(false)}}>Clear filters</button>
    </section>
    <section className="events-section">
      <div className="section-heading"><div><div className="eyebrow">{tab==="popular"?"THE CROWD HAS SPOKEN":tab==="saved"?"YOUR SHORTLIST":"OUT THERE, LONDON"}</div><h2>{tab==="popular"?"Popular right now":tab==="saved"?"Saved events":"Coming up"}</h2></div><span className="result-count">{visible.length} EVENTS</span></div>
      {loading ? <div className="empty">Loading what's on…</div> : visible.length===0 ? <div className="empty"><CalendarDays size={28}/><b>Nothing here just yet</b><span>Try changing your filters or check back soon.</span></div> :
        <div className="event-grid">{visible.map(event=><article className="event-card" key={event.id}>
          <div className="event-image" style={event.image_url?{backgroundImage:`linear-gradient(0deg,rgba(0,0,0,.55),transparent 70%),url("${event.image_url}")`}:undefined}>
            {!event.image_url && <span className="image-placeholder">{(event.category||"EVENT").toUpperCase()}</span>}
            <button className={`save-btn ${saved.includes(event.id)?"saved":""}`} onClick={()=>toggleSaved(event.id)} aria-label="Save event"><Bookmark size={18} fill={saved.includes(event.id)?"currentColor":"none"}/></button>
            <span className="category-pill">{event.category||"Event"}</span>
          </div>
          <div className="event-content">
            <div className="date-line">{dateLabel(event.start_at).day.toUpperCase()} · {dateLabel(event.start_at).date} <span>{dateLabel(event.start_at).time}</span></div>
            <h3>{event.name}</h3>
            <div className="event-meta"><span>{event.venue || "Venue TBC"}{event.area?` · ${event.area}`:""}</span></div>
            <div className="event-facts"><b>{money(event)}</b><span>{event.age_min==null?"Check with organiser":`${event.age_min}+`}</span></div>
            <div className="card-actions">
              <button className={`going-btn ${going.includes(event.id)?"is-going":""}`} onClick={()=>toggleGoing(event.id)}><Check size={15}/>{going.includes(event.id)?"Going":"I'm going"} <span>· {event.going_count}</span></button>
              {event.ticket_url && <a className="ticket-btn" href={event.ticket_url} target="_blank" rel="noreferrer"><Ticket size={15}/> Tickets</a>}
            </div>
          </div>
        </article>)}</div>}
    </section>
    </>}
    <footer><b>WHAT'S ON<span className="brand-dot">?</span></b><span>Made for London. Made for you.</span><a href="/admin">Admin</a><small>Age limits are supplied by organisers. Always check before booking.</small></footer>
  </main>;
}
