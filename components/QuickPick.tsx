"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bookmark, X } from "lucide-react";

type Item = { id: string };

/** One event at a time: swipe or tap to save it or pass. */
export default function QuickPick<T extends Item>({ events, render, onSave, onClose }: {
  events: T[]; render: (event: T) => ReactNode; onSave: (id: string) => void; onClose: () => void;
}) {
  // Shuffled once, so saving an event doesn't reorder the pile.
  const [deck] = useState(() => [...events].sort(() => Math.random() - 0.5));
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const [kept, setKept] = useState(0);
  const start = useRef<number | null>(null);
  const event = deck[index];

  function choose(save: boolean) {
    if (!event) return;
    if (save) { onSave(event.id); setKept((n) => n + 1); }
    setDrag(0); setIndex((n) => n + 1);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  return <div className="pick" role="dialog" aria-modal="true" aria-label="Quick pick">
    <div className="pick-inner">
      <div className="pick-top"><b>Quick pick</b><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
      {event ? <>
        <p className="pick-hint">Swipe right to save, left to pass · {index + 1} of {deck.length}</p>
        <div key={event.id} className="pick-card" style={{ transform: `translateX(${drag}px) rotate(${drag / 18}deg)` }}
          onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("a,button")) { start.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); } }}
          onPointerMove={(e) => { if (start.current !== null) setDrag(e.clientX - start.current); }}
          onPointerUp={() => { if (start.current !== null) { start.current = null; if (Math.abs(drag) > 90) choose(drag > 0); else setDrag(0); } }}
          onPointerCancel={() => { start.current = null; setDrag(0); }}>
          {drag !== 0 && <span className={`pick-stamp ${drag > 0 ? "yes" : "no"}`}>{drag > 0 ? "SAVE" : "PASS"}</span>}
          {render(event)}
        </div>
        <div className="pick-actions">
          <button onClick={() => choose(false)}><X size={20} /> Pass</button>
          <button className="save" onClick={() => choose(true)}><Bookmark size={20} /> Save</button>
        </div>
      </> : <div className="empty"><b>That’s the lot</b><span>You saved {kept} {kept === 1 ? "event" : "events"}.</span><button className="ticket-btn" onClick={onClose}>Done</button></div>}
    </div>
  </div>;
}
