/** The quiz answers. They are kept in the visitor's browser and never sent to the server. */
export type AgeGroup = "16-17" | "18-20" | "21-25" | "26+" | "under16";
export type Profile = { name: string; ageGroup: AgeGroup | null; area: string; interests: string[]; skipped?: boolean };

const KEY = "wo_profile";
export const SKIPPED: Profile = { name: "", ageGroup: null, area: "Anywhere", interests: [], skipped: true };
export const AGE_LABELS: Record<AgeGroup, string> = { "16-17": "16–17", "18-20": "18–20", "21-25": "21–25", "26+": "26 or over", under16: "Under 16" };
export const isAdult = (p: Profile) => p.ageGroup === "18-20" || p.ageGroup === "21-25" || p.ageGroup === "26+";

export function loadProfile(): Profile | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || "null");
    return p && Array.isArray(p.interests) ? p : null;
  } catch { return null; }
}
export function saveProfile(p: Profile | null) {
  try { p ? localStorage.setItem(KEY, JSON.stringify(p)) : localStorage.removeItem(KEY); } catch { /* private browsing */ }
}

type Listing = { area: string | null; category: string | null };
/** Splits events into those for this visitor and the rest, with their interests first in each. Date order is kept otherwise. */
export function tailor<T extends Listing>(events: T[], p: Profile) {
  const likes = (e: T) => p.interests.includes(e.category ?? "");
  const near = (e: T) => (p.area === "Anywhere" ? likes(e) : e.area === p.area);
  const ordered = [...events].sort((a, b) => Number(likes(b)) - Number(likes(a)));
  return { picked: ordered.filter(near), rest: ordered.filter((e) => !near(e)) };
}
