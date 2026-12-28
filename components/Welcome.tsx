"use client";
import { useState } from "react";
import { AGE_LABELS, SKIPPED, type AgeGroup, type Profile } from "@/lib/profile";
import { CATEGORY_STYLES } from "@/lib/categories";

const AGES: AgeGroup[] = ["16-17", "18-20", "21-25", "26+", "under16"];
const AREAS = ["Central London", "North London", "South London", "East London", "West London", "Anywhere"];

export default function Welcome({ initial, onDone }: { initial: Profile | null; onDone: (p: Profile) => void }) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState(initial?.name ?? "");
  const [ageGroup, setAgeGroup] = useState<AgeGroup | null>(initial?.ageGroup ?? null);
  const [area, setArea] = useState(initial?.area ?? "Anywhere");
  const [interests, setInterests] = useState<string[]>(initial?.interests ?? []);
  const under18 = ageGroup === "16-17";
  const choices = CATEGORY_STYLES.filter((c) => c.name !== "Other" && !(under18 && c.name === "Nightlife"));

  function next(e: React.FormEvent) {
    e.preventDefault();
    const answers = { name: name.trim(), ageGroup, area, interests: interests.filter((i) => choices.some((c) => c.name === i)) };
    if (step === 2 && ageGroup === "under16") onDone({ ...answers, interests: [] });
    else if (step === 4) onDone(answers);
    else setStep(step + 1);
  }

  const option = (label: string, on: boolean, pick: () => void) =>
    <button type="button" key={label} className={`quiz-option ${on ? "on" : ""}`} aria-pressed={on} onClick={pick}>{label}{on && <span>✓</span>}</button>;

  return <form className="quiz" onSubmit={next}>
    <div className="quiz-bar" aria-label={`Step ${step} of 4`}>{[1, 2, 3, 4].map((n) => <i key={n} className={n <= step ? "on" : ""} />)}</div>
    {step === 1 && <>
      <div className="brand">What’s On <span className="sticker">?</span></div>
      <h1>Hey! What should we call you?</h1>
      <input aria-label="Your first name" value={name} onChange={(e) => setName(e.target.value)} placeholder="First name or nickname" maxLength={24} autoComplete="off" />
      <p>This stays on your device. We don’t save it on our servers.</p>
    </>}
    {step === 2 && <>
      <h1>How old are you{name.trim() ? `, ${name.trim()}` : ""}?</h1>
      <p>So we only show things that suit your age.</p>
      {AGES.map((a) => option(AGE_LABELS[a], ageGroup === a, () => setAgeGroup(a)))}
    </>}
    {step === 3 && <>
      <h1>Where in London?</h1>
      <p>Pick an area. No GPS or address needed.</p>
      {AREAS.map((a) => option(a, area === a, () => setArea(a)))}
    </>}
    {step === 4 && <>
      <h1>What are you into?</h1>
      <p>Pick as many as you like.</p>
      <div className={`tiles quiz-tiles ${interests.length ? "picked" : ""}`}>
        {choices.map(({ name: c, color, ink, Icon }) => <button type="button" key={c} className="tile" style={{ background: color, color: ink }} aria-pressed={interests.includes(c)}
          onClick={() => setInterests(interests.includes(c) ? interests.filter((i) => i !== c) : [...interests, c])}><Icon size={22} />{c}</button>)}
      </div>
    </>}
    <div className="quiz-actions">
      <button className="quiz-next" disabled={step === 2 && !ageGroup}>{step === 4 ? "Show my London" : "Next"}</button>
      {step === 1
        ? <button type="button" className="clear-filters" onClick={() => onDone(SKIPPED)}>Skip the quiz</button>
        : <button type="button" className="clear-filters" onClick={() => setStep(step - 1)}>Back</button>}
    </div>
  </form>;
}
