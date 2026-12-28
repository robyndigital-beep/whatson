// Clubs, bars, pubs and sports venues in London from OpenStreetMap (ODbL: credit is required).
import { adminDb } from "@/lib/server";
import { areaFromText, safeUrl, USER_AGENT } from "@/lib/web-events";

const TYPES: Record<string, string> = { nightclub: "Nightclub", bar: "Bar", pub: "Pub" };
const SPORTS = ["stadium", "sports_centre", "ice_rink", "bowling_alley"];
// Small searches are far less likely to time out than one for everything.
const FILTERS = ['["amenity"="pub"]', '["amenity"="bar"]', '["amenity"="nightclub"]',
  `["leisure"~"^(${SPORTS.join("|")})$"]["access"!~"^(private|no)$"]`];
const query = (filter: string) => `[out:json][timeout:90];
area["name"="Greater London"]["admin_level"="5"]->.london;
nwr${filter}["name"](area.london);
out tags center;`;

function areaFromPoint(lat: number, lon: number): string {
  const north = lat - 51.5115, east = (lon + 0.118) * 0.62; // 0.62 evens out degrees of longitude
  if (Math.hypot(north, east) < 0.025) return "Central London";
  if (Math.abs(north) > Math.abs(east)) return north > 0 ? "North London" : "South London";
  return east > 0 ? "East London" : "West London";
}

const NOT_VENUE_SITES = /(^|\.)(facebook|instagram|twitter|x|tiktok|google|linktr|tripadvisor|youtube)\.(com|ee|co\.uk)$/;

/** The map often gives http or a bare domain, so ask for https. Social pages are not read. */
export function venueWebsite(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const first = value.split(";")[0].trim().replace(/^http:\/\//i, "https://");
  return safeUrl(/^https:\/\//i.test(first) ? first : `https://${first}`);
}

export function toSources(venues: { website_url: string | null; venue_type: string }[]) {
  const sources = new Map<string, { url: string; category: string; age_min: number | null }>();
  for (const { website_url: url, venue_type } of venues) {
    if (!url || NOT_VENUE_SITES.test(new URL(url).hostname)) continue;
    // Bars, pubs and clubs are treated as 18+, even if a sports venue shares the website.
    if (venue_type !== "Sports") sources.set(url, { url, category: "Nightlife", age_min: 18 });
    else if (!sources.has(url)) sources.set(url, { url, category: "Sports", age_min: null });
  }
  return [...sources.values()];
}

export function toVenues(elements: any[], now = new Date()) {
  return elements.flatMap((el) => {
    const tags = el.tags ?? {};
    const type = TYPES[tags.amenity]
      ?? (SPORTS.includes(tags.leisure) && !["private", "no"].includes(tags.access) ? "Sports" : undefined);
    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
    if (!type || !tags.name) return [];
    const source_url = `https://www.openstreetmap.org/${el.type}/${el.id}`;
    return [{
      source: "osm", external_id: `${el.type}/${el.id}`, name: String(tags.name).slice(0, 200), venue_type: type,
      area: lat && lon ? areaFromPoint(lat, lon) : areaFromText(tags["addr:postcode"] ?? ""),
      website_url: venueWebsite(tags.website ?? tags["contact:website"]), source_url, updated_at: now.toISOString(),
    }];
  });
}

// Public copies of the same service; the next is tried if one is busy or unreachable.
const SERVERS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];

async function findPlaces(filter: string) {
  const problems: string[] = [];
  for (const server of SERVERS) {
    try {
      const response = await fetch(server, {
        method: "POST", cache: "no-store", signal: AbortSignal.timeout(100000),
        headers: { "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ data: query(filter) }),
      });
      if (!response.ok) throw new Error(`answered ${response.status}`);
      const answer = await response.json();
      const rows = toVenues(answer.elements ?? []);
      // A "remark" means the server stopped early, so ask the next one for the full list.
      if (rows.length && !answer.remark) return rows;
      throw new Error(`returned no places. ${answer.remark ?? ""}`.trim());
    } catch (error) {
      const cause = error instanceof Error ? (error.cause as { code?: string } | undefined)?.code ?? error.message : String(error);
      problems.push(`${new URL(server).hostname}: ${cause}`);
    }
  }
  throw new Error(`OpenStreetMap could not be read (${problems.join("; ")})`);
}

export async function importPlaces() {
  const rows: ReturnType<typeof toVenues> = [];
  const failures: string[] = [];
  for (const filter of FILTERS) {
    // Whatever can be read is saved; the rest is tried again on the next run.
    try { rows.push(...await findPlaces(filter)); } catch (error) { failures.push(error instanceof Error ? error.message : String(error)); }
  }
  if (failures.length) console.warn(`${failures.length} of ${FILTERS.length} searches failed. ${failures[0]}`);
  if (!rows.length) throw new Error(failures[0] ?? "OpenStreetMap returned no places");
  const db = adminDb();
  for (let start = 0; start < rows.length; start += 500) {
    // is_visible is left out so that hidden places stay hidden.
    const { error } = await db.from("venues").upsert(rows.slice(start, start + 500), { onConflict: "source,external_id" });
    if (error) throw new Error(error.message);
  }
  const sources = toSources(rows);
  for (let start = 0; start < sources.length; start += 500) {
    // Existing websites are left as they are, including ones turned off.
    const { error } = await db.from("event_sources").upsert(sources.slice(start, start + 500), { onConflict: "url", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  return { places: rows.length, websites: sources.length };
}
