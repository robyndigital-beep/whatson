"use client";
import { useEffect, useState } from "react";
import WebSources from "@/components/WebSources";

type E = { id:string; name:string; start_at:string; area:string|null; is_visible:boolean; source:string };
export default function AdminPage() {
  const [secret,setSecret] = useState("");
  const [unlocked,setUnlocked] = useState(false);
  const [events,setEvents] = useState<E[]>([]);
  const [message,setMessage] = useState("");
  const [form,setForm] = useState({name:"",start_at:"",end_at:"",area:"Central London",venue:"",category:"Music",price_min:"",is_free:false,age_min:"",ticket_url:"",description:""});
  async function load() {
    const r=await fetch("/api/admin/list",{headers:{"x-admin-secret":secret}});
    if(r.ok){setEvents(await r.json());setUnlocked(true)}else setMessage("Admin password not accepted.");
  }
  useEffect(()=>{const s=sessionStorage.getItem("wo_admin");if(s){setSecret(s)}},[]);
  async function add(e:React.FormEvent){e.preventDefault();const r=await fetch("/api/admin/events",{method:"POST",headers:{"Content-Type":"application/json","x-admin-secret":secret},body:JSON.stringify({...form,start_at:new Date(form.start_at).toISOString(),end_at:form.end_at?new Date(form.end_at).toISOString():null})});setMessage(r.ok?"Event added.":(await r.json()).error);if(r.ok){setForm({...form,name:"",venue:"",ticket_url:"",description:"",end_at:""});load()}}
  async function hide(id:string, visible:boolean){await fetch("/api/admin/events",{method:"PATCH",headers:{"Content-Type":"application/json","x-admin-secret":secret},body:JSON.stringify({id,is_visible:!visible})});load()}
  return <main className="admin-wrap"><a href="/" className="back">← Back to What's On?</a><h1>Admin desk</h1><p>Manage local listings and moderate imported events.</p>
    {!unlocked ? <section className="admin-panel"><h2>Admin access</h2><form onSubmit={e=>{e.preventDefault();sessionStorage.setItem("wo_admin",secret);load()}}><label>Admin password<input type="password" value={secret} onChange={e=>setSecret(e.target.value)} required/></label><button>Unlock admin</button></form></section> :
    <><WebSources secret={secret}/><section className="admin-panel"><h2>Add a local event</h2><form onSubmit={add} className="admin-form">
      <label>Event name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
      <label>Date & time<input required type="datetime-local" value={form.start_at} onChange={e=>setForm({...form,start_at:e.target.value})}/></label>
      <label>Ends (optional)<input type="datetime-local" min={form.start_at} value={form.end_at} onChange={e=>setForm({...form,end_at:e.target.value})}/></label>
      <label>Venue<input value={form.venue} onChange={e=>setForm({...form,venue:e.target.value})}/></label>
      <label>Area<select value={form.area} onChange={e=>setForm({...form,area:e.target.value})}>{["Central London","North London","South London","East London","West London","Greater London"].map(x=><option>{x}</option>)}</select></label>
      <label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{["Music","Arts & Theatre","Sports","Comedy","Nightlife","Community","Other"].map(x=><option>{x}</option>)}</select></label>
      <label>Minimum age<select value={form.age_min} onChange={e=>setForm({...form,age_min:e.target.value})}><option value="">Unknown — check with organiser</option><option value="16">16+</option><option value="18">18+</option></select></label>
      <label>Price (£)<input type="number" min="0" step="0.01" value={form.price_min} onChange={e=>setForm({...form,price_min:e.target.value})}/></label>
      <label>Ticket link<input type="url" value={form.ticket_url} onChange={e=>setForm({...form,ticket_url:e.target.value})}/></label>
      <label className="check-label"><input type="checkbox" checked={form.is_free} onChange={e=>setForm({...form,is_free:e.target.checked,price_min:e.target.checked?"0":form.price_min})}/> Free event</label>
      <label className="wide">Description<textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
      <button className="wide">Publish event</button>
    </form></section>
    <section className="admin-panel"><h2>Moderate events</h2>{events.map(e=><div className="admin-event" key={e.id}><span><b>{e.name}</b><small>{e.source} · {new Date(e.start_at).toLocaleString("en-GB")}</small></span><button onClick={()=>hide(e.id,e.is_visible)}>{e.is_visible?"Hide":"Show"}</button></div>)}</section></>}
    {message&&<p className="admin-message">{message}</p>}
  </main>;
}
