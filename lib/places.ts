// Clubs, bars and pubs in London from OpenStreetMap (ODbL: credit is required).
import { adminDb } from "@/lib/server";
import { areaFromText, safeUrl, USER_AGENT } from "@/lib/web-events";

const TYPES: Record<string, string> = { nightclub: "Nightclub", bar: "Bar", pub: "Pub" };
const QUERY = `[out:json][timeout:40];
area["ISO3166-2"="GB-LND"][admin_level=4]->.london;
nwr["amenity"~"^(bar|pub|nightclub)$"]["name"](area.london);
out tags center;`;

function areaFromPoint(lat: number, lon: number): string {
  const north = lat - 51.5115, east = (lon + 0.118) * 0.62; // 0.62 evens out degrees of longitude
  if (Math.hypot(north, east) < 0.025) return "Central London";
  if (Math.abs(north) > Math.abs(east)) return north > 0 ? "North London" : "South London";
  return east > 0 ? "East London" : "West London";
}

export function toVenues(elements: any[], now = new Date()) {
  return elements.flatMap((el) => {
    const tags = el.tags ?? {};
    const type = TYPES[tags.amenity];
    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
    if (!type || !tags.name) return [];
    const source_url = `https://www.openstreetmap.org/${el.type}/${el.id}`;
    return [{
      source: "osm", external_id: `${el.type}/${el.id}`, name: String(tags.name).slice(0, 200), venue_type: type,
      area: lat && lon ? areaFromPoint(lat, lon) : areaFromText(tags["addr:postcode"] ?? ""),
      website_url: safeUrl(tags.website ?? tags["contact:website"]), source_url, updated_at: now.toISOString(),
    }];
  });
}

export async function importPlaces() {
  const response = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(50000),
    headers: { "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ data: QUERY }),
  });
  if (!response.ok) throw new Error(`OpenStreetMap service answered ${response.status}. Try again later.`);
  const rows = toVenues((await response.json()).elements ?? []);
  const db = adminDb();
  for (let start = 0; start < rows.length; start += 500) {
    // is_visible is left out so that hidden places stay hidden.
    const { error } = await db.from("venues").upsert(rows.slice(start, start + 500), { onConflict: "source,external_id" });
    if (error) throw new Error(error.message);
  }
  return rows.length;
}
