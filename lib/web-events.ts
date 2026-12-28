// Reads events from web pages that publish schema.org "Event" data (JSON-LD),
// the same data search engines use. Pages without it yield nothing.
import { createHash } from "crypto";
import { adminDb } from "@/lib/server";

export const USER_AGENT = "WhatsOnLondon/1.0 (event listings; links back to each source)";
const CATEGORIES = ["Music", "Arts & Theatre", "Sports", "Comedy", "Nightlife", "Community", "Other"];

export type Source = { id: string; url: string; category: string | null; age_min: number | null };

/** Only ordinary public https addresses. */
export function safeUrl(value: unknown, base?: string): string | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value, base);
    const host = url.hostname;
    if (url.protocol !== "https:" || !host.includes(".") || /^[\d.]+$/.test(host) || host.startsWith("[") || /\.(local|internal)$/.test(host)) return null;
    return url.toString();
  } catch { return null; }
}

/** Minimal robots.txt check for the rules that apply to every crawler. */
export function allowedByRobots(robots: string, path: string): boolean {
  let applies = false, inRules = false, best = { length: -1, allow: true };
  for (const line of robots.split("\n")) {
    const match = line.replace(/#.*/, "").match(/^\s*(user-agent|allow|disallow)\s*:\s*(.*?)\s*$/i);
    if (!match) continue;
    const key = match[1].toLowerCase(), value = match[2];
    if (key === "user-agent") {
      if (inRules) { applies = false; inRules = false; }
      if (value === "*" || value.toLowerCase().startsWith("whatsonlondon")) applies = true;
      continue;
    }
    inRules = true;
    if (!applies || !value) continue;
    const pattern = new RegExp("^" + value.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (pattern.test(path) && value.length > best.length) best = { length: value.length, allow: key === "allow" };
  }
  return best.allow;
}

function findEvents(node: any, found: any[]) {
  if (Array.isArray(node)) { node.forEach((n) => findEvents(n, found)); return; }
  if (!node || typeof node !== "object") return;
  const types = ([] as unknown[]).concat(node["@type"] ?? []);
  if (node.startDate && types.some((t) => typeof t === "string" && /(Event|Festival)$/.test(t))) found.push(node);
  for (const value of Object.values(node)) if (value && typeof value === "object") findEvents(value, found);
}

/** A time with no zone is read as London time. */
export function londonDate(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  if (/T.*(Z|[+-]\d{2}:?\d{2})$/.test(value)) { const d = new Date(value); return Number.isNaN(d.getTime()) ? null : d; }
  const local = value.length === 10 ? `${value}T12:00:00` : value;
  const guess = new Date(`${local}Z`);
  if (Number.isNaN(guess.getTime())) return null;
  const zone = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", timeZoneName: "shortOffset" })
    .formatToParts(guess).find((p) => p.type === "timeZoneName")?.value;
  return new Date(guess.getTime() - (zone === "GMT+1" ? 3600000 : 0));
}

const text = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim().slice(0, max) || null : null;

const NAMED: Record<string, string> = { amp: "&", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", hellip: "…", pound: "£" };

/** Turns codes such as &#8211; back into the characters they stand for. */
export const decode = (v: string) => v.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, code: string) => {
  if (code[0] !== "#") return NAMED[code.toLowerCase()] ?? all;
  const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
  return n <= 0x10ffff ? String.fromCodePoint(n) : all;
});

/** A longer listing is a repeating night written as one event, so its date means little. */
const MAX_DAYS = 60;

export function parseEvents(html: string, source: Source, now = new Date()) {
  const found: any[] = [];
  for (const match of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { findEvents(JSON.parse(match[1]), found); } catch { /* skip a broken block */ }
  }
  const rows = new Map<string, Record<string, unknown>>();
  for (const e of found) {
    const name = text(e.name, 200);
    const start = londonDate(e.startDate);
    // A date with no time means the event runs until the end of that day.
    const last = typeof e.endDate === "string" && e.endDate.length === 10 ? `${e.endDate}T23:59:00` : e.endDate;
    const finish = londonDate(last);
    const end = start && finish && finish > start ? finish : null;
    if (!name || !start || (end ?? start) < now) continue;
    if (end && end.getTime() - start.getTime() > MAX_DAYS * 86400000) continue;
    const place = ([] as any[]).concat(e.location ?? [])[0];
    const address = typeof place?.address === "string" ? place.address
      : [place?.address?.streetAddress, place?.address?.addressLocality, place?.address?.postalCode].filter(Boolean).join(", ");
    const offers = ([] as any[]).concat(e.offers ?? []);
    const prices = offers.flatMap((o) => [o?.price, o?.lowPrice, o?.highPrice])
      .filter((p) => p !== undefined && p !== null && p !== "").map(Number).filter((p) => Number.isFinite(p) && p >= 0);
    const description = text(e.description, 600);
    const stated = String(e.typicalAgeRange ?? "").match(/^\s*(\d{1,2})/);
    const adult = /\b(18\s*\+|over[- ]18s)/i.test(`${name} ${description ?? ""}`);
    const ages = [source.age_min, stated ? Number(stated[1]) : null, adult ? 18 : null].filter((a): a is number => a !== null);
    const ageMin = ages.length ? Math.max(...ages) : null;
    const image = ([] as any[]).concat(e.image ?? [])[0];
    const link = safeUrl(e.url, source.url) ?? source.url;
    const id = createHash("sha256").update(`${link}|${name}|${start.toISOString()}`).digest("hex").slice(0, 32);
    rows.set(id, {
      source: "web", external_id: id, name: decode(name), description: description && decode(description), start_at: start.toISOString(), end_at: end?.toISOString() ?? null,
      venue: decode(text(place?.name, 200) ?? "") || null, area: areaFromText(`${place?.name ?? ""} ${address}`),
      category: source.category && CATEGORIES.includes(source.category) ? source.category : "Other",
      price_min: prices.length ? Math.min(...prices) : null, price_max: prices.length ? Math.max(...prices) : null,
      currency: text(offers[0]?.priceCurrency, 3) ?? "GBP",
      is_free: e.isAccessibleForFree === true || (prices.length > 0 && Math.max(...prices) === 0),
      age_min: ageMin, age_label: ageMin ? `${ageMin}+` : "Check with organiser",
      ticket_url: link, image_url: safeUrl(typeof image === "string" ? image : image?.url, source.url),
      status: /Cancelled|Postponed/i.test(String(e.eventStatus ?? "")) ? "cancelled" : "active",
      updated_at: now.toISOString(),
    });
  }
  return [...rows.values()];
}

/** A rough area from the postcode district. */
export function areaFromText(value: string): string {
  const code = value.toUpperCase().match(/\b(EC|WC|NW|SE|SW|N|E|W)\d[0-9A-Z]?\s*\d[A-Z]{2}\b/)?.[1];
  if (!code) return "Greater London";
  if (code === "EC" || code === "WC") return "Central London";
  if (code === "N" || code === "NW") return "North London";
  if (code === "E") return "East London";
  if (code === "W") return "West London";
  return "South London";
}

/** Follows redirects one at a time, so none can lead to a non-public address. */
async function read(url: string) {
  const signal = AbortSignal.timeout(8000);
  for (let hop = 0; hop < 5; hop++) {
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT }, cache: "no-store", redirect: "manual", signal });
    const next = response.status >= 300 && response.status < 400 ? response.headers.get("location") : null;
    if (!next) return response;
    const safe = safeUrl(next, url);
    if (!safe) throw new Error("The page redirects to an address that isn't allowed");
    url = safe;
  }
  throw new Error("Too many redirects");
}

/** The first link on the same site that looks like a what's-on or events page. */
export function eventsLink(html: string, pageUrl: string): string | null {
  const host = (u: string) => new URL(u).hostname.replace(/^www\./, "");
  for (const match of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["']/gi)) {
    const link = safeUrl(match[1], pageUrl);
    if (link && link !== pageUrl && host(link) === host(pageUrl) && /(what'?s[-_]?on|events?|gigs|listings)\b/i.test(new URL(link).pathname)) return link;
  }
  return null;
}

async function readPage(url: string): Promise<string> {
  const { origin, pathname, search } = new URL(url);
  const robots = await read(`${origin}/robots.txt`);
  if (robots.ok && !allowedByRobots(await robots.text(), pathname + search)) throw new Error("The site asks robots not to read this page");
  const response = await read(url);
  if (!response.ok) throw new Error(`The page answered ${response.status}`);
  return (await response.text()).slice(0, 2_000_000);
}

async function readSource(source: Source): Promise<number> {
  const url = safeUrl(source.url);
  if (!url) throw new Error("Not a public https address");
  const html = await readPage(url);
  let rows = parseEvents(html, source);
  // A home page often only links to the events, so try that one page too.
  const link = rows.length ? null : eventsLink(html, url);
  if (link) rows = parseEvents(await readPage(link), { ...source, url: link });
  if (rows.length) {
    const { error } = await adminDb().from("events").upsert(rows, { onConflict: "source,external_id" });
    if (error) throw new Error(error.message);
  }
  return rows.length;
}

export async function importWebEvents(budgetMs = 25000) {
  const db = adminDb();
  // Least recently read first, so a long list is worked through over several runs.
  const { data: sources, error } = await db.from("event_sources").select("id,url,category,age_min")
    .eq("enabled", true).order("last_run_at", { ascending: true, nullsFirst: true }).limit(1000);
  if (error) throw new Error(error.message);
  // Different sites are read side by side; pages on the same site take turns.
  const sites = new Map<string, Source[]>();
  for (const source of sources as Source[]) {
    const host = safeUrl(source.url) ? new URL(source.url).hostname : source.url;
    sites.set(host, [...(sites.get(host) ?? []), source]);
  }
  const queue = [...sites.values()];
  const started = Date.now();
  const results: { url: string; result: string }[] = [];
  async function worker() {
    for (let site = queue.shift(); site; site = queue.shift()) {
      for (const source of site) {
        if (Date.now() - started > budgetMs) return;
        let result: string;
        try {
          const count = await readSource(source);
          result = count ? `${count} upcoming events` : "No readable events";
        } catch (problem) {
          result = problem instanceof Error ? problem.message : "Failed";
        }
        await db.from("event_sources").update({ last_run_at: new Date().toISOString(), last_result: result }).eq("id", source.id);
        results.push({ url: source.url, result });
      }
    }
  }
  await Promise.all(Array.from({ length: 15 }, worker));
  const now = new Date().toISOString();
  await db.from("events").update({ status: "past" }).or(`end_at.lt.${now},and(end_at.is.null,start_at.lt.${now})`);
  return results;
}
