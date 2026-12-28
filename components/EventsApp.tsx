"use client";

import { useEffect, useMemo, useState } from "react";
import { Bookmark, CalendarPlus, Check, Compass, Dices, Layers, Flame, MapPin, Moon, Search, Share2, Sun, Ticket, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import Places from "@/components/Places";
import QuickPick from "@/components/QuickPick";
import Welcome from "@/components/Welcome";
import { AGE_LABELS, isAdult, loadProfile, saveProfile, tailor, type Profile } from "@/lib/profile";
import { calendarFile } from "@/lib/calendar";
import { CATEGORY_STYLES, categoryStyle } from "@/lib/categories";

type EventItem = {
  id: string; name: string; description: string | null; start_at: string; end_at?: string | null;
  area: string | null; venue: string | null; price_min: number | null;
  price_max: number | null; currency: string | null; age_min: number | null;
  age_label: string | null; ticket_url: string | null; category: string | null;
  image_url: string | null; going_count: number; is_free: boolean;
};

const areas = ["All areas", "Central London", "North London", "South London", "East London", "West London", "Greater London"];

function money(event: EventItem) {
  if (event.is_free || event.price_min === 0) return "Free";
  if (event.price_min == null) return "Price TBC";
  const fmt = (n: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: event.currency || "GBP", maximumFractionDigits: 0 }).format(n);
  if (event.price_max != null && event.price_max !== event.price_min) return `${fmt(event.price_min)}–${fmt(event.price_max)}`;
  return `From ${fmt(event.price_min)}`;
}
/** The calendar day in London, written YYYY-MM-DD. */
function londonDay(value: string | number | Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date(value));
}
function dateLabel(value: string) {
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", ...options }).format(new Date(value));
  return { weekday: part({ weekday: "short" }), day: part({ day: "numeric" }), month: part({ month: "short" }), time: part({ hour: "2-digit", minute: "2-digit" }) };
}
/** The day to list an event under: today if it has already started and is still on. */
function showingOn(event: EventItem) {
  return new Date(event.start_at).getTime() < Date.now() ? new Date().toISOString() : event.start_at;
}
function countdown(event: EventItem) {
  const days = Math.round((Date.parse(londonDay(event.start_at)) - Date.parse(londonDay(Date.now()))) / 86_400_000);
  if (days < 0) return "On now";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return days <= 30 ? `In ${days} days` : null;
}
function dayHeading(value: string) {
  const day = londonDay(value);
  if (day === londonDay(Date.now())) return "Today";
  if (day === londonDay(Date.now() + 86_400_000)) return "Tomorrow";
  const d = dateLabel(value);
  return `${d.weekday} ${d.day} ${d.month}`;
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
  const [when, setWhen] = useState<"all" | "today" | "week">("all");
  const [freeOnly, setFreeOnly] = useState(false);
  const [age, setAge] = useState("under18");
  const [saved, setSaved] = useState<string[]>([]);
  const [going, setGoing] = useState<string[]>([]);
  const [dark, setDark] = useState(false);
  const [loading, setLoading] = useState(true);
  // undefined until the browser has been checked; null means the quiz has not been taken.
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [spot, setSpot] = useState("");
  const [party, setParty] = useState(0);

  async function load(quietly = false) {
    if (!quietly) setLoading(true);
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
    const choice = localStorage.getItem("wo_dark");
    setDark(choice ? choice === "true" : window.matchMedia("(prefers-color-scheme: dark)").matches);
    const known = loadProfile();
    setProfile(known);
    if (known && isAdult(known)) setAge("any");
    load();
  }, []);
  function finishQuiz(next: Profile) {
    saveProfile(next); setProfile(next); setEditing(false);
    setAge(isAdult(next) ? "any" : "under18");
    setCategory("All"); setArea("All areas"); setTab("home");
  }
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
      setGoing(next); localStorage.setItem("wo_going", JSON.stringify(next)); load(true);
      if (!wasGoing) { setParty(n => n + 1); setTimeout(() => setParty(0), 1600); }
    }
  }
  function addToCalendar(event: EventItem) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([calendarFile(event)], { type: "text/calendar" }));
    link.download = "event.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const [copied, setCopied] = useState("");
  async function share(event: EventItem) {
    const url = event.ticket_url || window.location.origin;
    try {
      if (navigator.share) await navigator.share({ title: event.name, url });
      else { await navigator.clipboard.writeText(url); setCopied(event.id); setTimeout(() => setCopied(""), 2000); }
    } catch { /* the visitor closed the share menu */ }
  }
  function toggleDark() {
    const next = !dark; setDark(next); localStorage.setItem("wo_dark", String(next));
  }

  const visible = useMemo(() => events.filter(e => {
    const haystack = `${e.name} ${e.area || ""} ${e.venue || ""} ${e.category || ""}`.toLowerCase();
    if (query && !haystack.includes(query.toLowerCase())) return false;
    if (category !== "All" && e.category !== category) return false;
    if (area !== "All areas" && e.area !== area) return false;
    const first = londonDay(e.start_at), last = londonDay(e.end_at || e.start_at);
    if (date && (date < first || date > last)) return false;
    if (when === "today" && (first > londonDay(Date.now()) || last < londonDay(Date.now()))) return false;
    if (when === "week" && first > londonDay(Date.now() + 6 * 86_400_000)) return false;
    if (freeOnly && !e.is_free) return false;
    // Unknown age limits are excluded from age-specific views: never imply
    // that an event is suitable for under-18s when the organiser has not said.
    // By default, 18+ and Nightlife listings stay hidden until the visitor opts in.
    if (age === "under18" && ((e.age_min ?? 0) >= 18 || e.category === "Nightlife")) return false;
    if (age === "16" && (e.age_min == null || e.age_min > 16)) return false;
    return true;
  }).filter(e => tab !== "saved" || saved.includes(e.id))
    .sort((a,b) => tab === "popular" ? b.going_count - a.going_count : new Date(showingOn(a)).getTime() - new Date(showingOn(b)).getTime()), [events, query, category, area, date, when, freeOnly, age, tab, saved]);

  const under18 = profile?.ageGroup === "16-17";
  const personal = tab === "home" && profile && !profile.skipped ? profile : null;
  // Popular and Saved keep one list; Discover is split into days, or by what suits the visitor.
  const groups: { heading: string | null; events: EventItem[] }[] = [];
  for (const event of personal ? [] : visible) {
    const heading = tab === "home" ? dayHeading(showingOn(event)) : null;
    const last = groups[groups.length - 1];
    if (last && last.heading === heading) last.events.push(event);
    else groups.push({ heading, events: [event] });
  }
  if (personal) {
    const { picked, rest } = tailor(visible, personal);
    const where = personal.area === "Anywhere" ? "" : ` in ${personal.area}`;
    if (picked.length) groups.push({ heading: `Picked for you${where}`, events: picked });
    if (rest.length) groups.push({ heading: picked.length ? "Elsewhere in London" : `Nothing${where || " picked"} yet. Here’s what’s on elsewhere`, events: rest });
  }
  const clear = () => { setQuery(""); setCategory("All"); setArea("All areas"); setDate(""); setWhen("all"); setAge(profile && isAdult(profile) ? "any" : "under18"); setFreeOnly(false); };

  function surprise() {
    const others = visible.length > 1 ? visible.filter(e => e.id !== spot) : visible;
    const chosen = others[Math.floor(Math.random() * others.length)];
    if (!chosen) return;
    setSpot(chosen.id);
    setTimeout(() => document.getElementById(`event-${chosen.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }

  function card(event: EventItem) {
    const style = categoryStyle(event.category);
    const d = dateLabel(showingOn(event));
    const startTime = dateLabel(event.start_at).time;
    const until = event.end_at && londonDay(event.end_at) !== londonDay(event.start_at) ? dateLabel(event.end_at) : null;
    const isSaved = saved.includes(event.id), isGoing = going.includes(event.id);
    const soon = countdown(event);
    return <article className={`event-card ${spot === event.id ? "spot" : ""}`} id={`event-${event.id}`} key={event.id}>
      {event.image_url && <div className="event-image" style={{ backgroundImage: `url("${event.image_url}")` }}/>}
      <div className="stub-row">
        <div className="stub" style={{ background: style.color, color: style.ink }}><span>{d.weekday}</span><b>{d.day}</b><span>{d.month}</span></div>
        <div className="event-content">
          <h3>{event.name}</h3>
          <div className="event-meta">{event.venue || "Venue TBC"}{event.area ? ` · ${event.area}` : ""}</div>
          <div className="event-facts">
            {money(event) === "Free" ? <span className="free">Free</span> : <b>{money(event)}</b>}
            {soon && <span className="countdown">{soon}</span>}
            <time>{startTime}</time>
            {until && <span>Until {until.day} {until.month}</span>}
            <span>{event.age_min == null ? "Check age with organiser" : `Ages ${event.age_min}+`}</span>
          </div>
        </div>
        <button className={`save-btn ${isSaved ? "saved" : ""}`} onClick={() => toggleSaved(event.id)} aria-label="Save event" aria-pressed={isSaved}><Bookmark size={18} fill={isSaved ? "currentColor" : "none"}/></button>
      </div>
      <div className="card-actions">
        <button className={`going-btn ${isGoing ? "is-going" : ""}`} onClick={() => toggleGoing(event.id)}><Check size={15}/>{isGoing ? "Going" : "I'm going"} · {event.going_count}</button>
        <button className="round-btn" onClick={() => addToCalendar(event)} aria-label="Add to calendar" title="Add to calendar"><CalendarPlus size={18}/></button>
        <button className="round-btn" onClick={() => share(event)} aria-label="Share" title="Share">{copied === event.id ? <Check size={18}/> : <Share2 size={18}/>}</button>
        {event.ticket_url && <a className="ticket-btn" href={event.ticket_url} target="_blank" rel="noreferrer"><Ticket size={15}/> Tickets</a>}
      </div>
    </article>;
  }

  if (profile === undefined) return <main className={dark ? "app dark" : "app"}/>;
  if (profile === null || editing) return <main className={dark ? "app dark" : "app"}><Welcome initial={profile} onDone={finishQuiz}/></main>;
  if (profile.ageGroup === "under16") return <main className={dark ? "app dark" : "app"}><div className="quiz">
    <div className="brand">What’s On <span className="sticker">?</span></div>
    <h1>This one’s for ages 16 and over</h1>
    <p>Thanks for stopping by. Come back when you’re 16.</p>
    <button className="clear-filters" onClick={()=>{saveProfile(null); setProfile(null);}}>I tapped the wrong answer</button>
  </div></main>;

  return <main className={dark ? "app dark" : "app"}>
    <header className="topbar">
      <a className="brand" href="/" aria-label="What's On?">What’s On <span className="sticker">?</span></a>
      <button className="icon-btn" onClick={toggleDark} aria-label="Toggle dark mode">{dark ? <Sun size={20}/> : <Moon size={20}/>}</button>
    </header>
    <section className="hero">
      {profile.skipped ? <><p>Things to do in London, ages 16–25.</p><div className="you"><button onClick={()=>setEditing(true)}>Take the quick quiz</button></div></> : <>
        <h1 className="greeting">Hi{profile.name ? ` ${profile.name}` : ""} 👋</h1>
        <div className="you">
          <span>📍 {profile.area}</span>{profile.ageGroup && <span>{AGE_LABELS[profile.ageGroup]}</span>}
          <button onClick={()=>setEditing(true)}>✎ Change</button>
        </div>
        {under18 && <div className="note">18+ events, clubs, bars and pubs are hidden. Always check age rules before you go.</div>}
      </>}
      <div className="searchbox"><Search size={20}/><input aria-label="Search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Gigs, football, Hackney…"/>{query && <button onClick={()=>setQuery("")} aria-label="Clear search"><X size={18}/></button>}</div>
      {tab !== "places" && <div className={`tiles ${category !== "All" ? "picked" : ""}`}>
        {CATEGORY_STYLES.filter(c => !(under18 && c.name === "Nightlife")).map(({ name, color, ink, Icon }) => <button key={name} className="tile" style={{ background: color, color: ink }} aria-pressed={category === name} onClick={()=>setCategory(category === name ? "All" : name)}><Icon size={22}/>{name}</button>)}
      </div>}
    </section>
    <nav className="tabs">
      <button className={tab==="home"?"active":""} onClick={()=>setTab("home")}><Compass size={17}/> Discover</button>
      <button className={tab==="popular"?"active":""} onClick={()=>setTab("popular")}><Flame size={17}/> Popular</button>
      <button className={tab==="saved"?"active":""} onClick={()=>setTab("saved")}><Bookmark size={17}/> Saved <span className="count">{saved.length}</span></button>
      <button className={tab==="places"?"active":""} onClick={()=>setTab("places")}><MapPin size={17}/> Places</button>
    </nav>
    {tab==="places" ? <Places adult={age==="any"} under18={under18} onAdult={()=>setAge("any")}/> : <>
    <section className="filters">
      <div className="filter-row">
        <label><span>Area</span><select value={area} onChange={e=>setArea(e.target.value)}>{areas.map(a=><option key={a}>{a}</option>)}</select></label>
        <label><span>Date</span><input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
        <label><span>Age</span><select value={age} onChange={e=>setAge(e.target.value)}><option value="under18">Hide 18+</option><option value="16">Confirmed 16+ only</option>{!under18 && <option value="any">I&apos;m 18+: show all</option>}</select></label>
      </div>
      <div className="when">
        {([["all","Coming up"],["today","Today"],["week","This week"]] as const).map(([value,label]) => <button key={value} className={`chip ${when===value?"on":""}`} aria-pressed={when===value} onClick={()=>setWhen(value)}>{label}</button>)}
        <button className={`chip ${freeOnly?"on":""}`} aria-pressed={freeOnly} onClick={()=>setFreeOnly(!freeOnly)}>{freeOnly && <Check size={15}/>} Free</button>
        <button className="clear-filters" onClick={clear}>Show everything</button>
      </div>
    </section>
    <section className="events-section">
      {tab !== "saved" && <div className="play">
        <button disabled={!visible.length} onClick={surprise}><Dices size={19}/> Surprise me</button>
        <button disabled={!visible.length} onClick={()=>setPicking(true)}><Layers size={19}/> Quick pick</button>
      </div>}
      {tab !== "home" && <div className="section-heading"><h2>{tab==="popular"?"Popular right now":"Saved events"}</h2><span className="result-count">{visible.length} events</span></div>}
      {loading ? <div aria-label="Loading events"><div className="skeleton"/><div className="skeleton"/><div className="skeleton"/></div>
        : visible.length===0 ? <div className="empty"><b>Nothing matches that yet</b><span>Try another day, type or area.</span><button className="ticket-btn" onClick={clear}>Show everything</button></div>
        : groups.map((group, i) => <div key={group.heading ?? i}>
            {group.heading && <h2 className="day-heading">{group.heading}</h2>}
            <div className="event-grid">{group.events.map(card)}</div>
          </div>)}
    </section>
    </>}
    {picking && <QuickPick events={visible.filter(e => !saved.includes(e.id))} render={card} onSave={id => { setSaved(current => { const next = current.includes(id) ? current : [...current, id]; localStorage.setItem("wo_saved", JSON.stringify(next)); return next; }); }} onClose={()=>setPicking(false)}/>}
    {party > 0 && <div className="confetti" aria-hidden="true">{Array.from({ length: 36 }, (_, i) => <i key={`${party}-${i}`} style={{ left: `${(i * 29) % 100}%`, animationDelay: `${(i % 9) * 0.06}s`, background: CATEGORY_STYLES[i % CATEGORY_STYLES.length].color }}/>)}</div>}
    <footer><b>What’s On?</b><span>Made for London. Made for you.</span><a href="/privacy">Privacy</a><a href="/admin">Admin</a><small>Age limits are supplied by organisers. Always check before booking.</small></footer>
  </main>;
}
