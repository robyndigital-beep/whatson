import { NextResponse } from "next/server";
import { adminDb } from "@/lib/server";

export const maxDuration = 60;

function classify(e: any) {
  const segment = e?.classifications?.[0]?.segment?.name || "";
  const genre = e?.classifications?.[0]?.genre?.name || "";
  const text = `${segment} ${genre}`.toLowerCase();
  if (text.includes("music")) return "Music";
  if (text.includes("arts") || text.includes("theatre")) return "Arts & Theatre";
  if (text.includes("sport")) return "Sports";
  if (text.includes("comedy")) return "Comedy";
  return "Other";
}
function areaFor(name: string) {
  const s = name.toLowerCase();
  if (/westminster|soho|covent|camden|holborn|shoreditch|city of london|southwark|waterloo|lambeth/.test(s)) return "Central London";
  if (/islington|haringey| barnet|tottenham|finsbury/.test(s)) return "North London";
  if (/brixton|peckham|croydon|wimbledon|greenwich|lewisham/.test(s)) return "South London";
  if (/hackney|stratford|bow|bethnal|newham|walthamstow/.test(s)) return "East London";
  if (/hammersmith|fulham|chelsea|kensington|ealing|shepherd/.test(s)) return "West London";
  return "Greater London";
}
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const apiKey = process.env.TICKETMASTER_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Ticketmaster API key is not configured" }, { status: 500 });
  try {
    const lat = process.env.LONDON_LAT || "51.5072", lon = process.env.LONDON_LON || "-0.1276";
    const url = new URL("https://app.ticketmaster.com/discovery/v2/events.json");
    url.search = new URLSearchParams({ apikey: apiKey, latlong: `${lat},${lon}`, radius: "35", unit: "km", countryCode: "GB", size: "200", sort: "date,asc", startDateTime: new Date().toISOString().slice(0, 19) + "Z", includeTBA: "yes", includeTBD: "yes" }).toString();
    // Ticketmaster serves at most 1,000 results for one search: five pages of 200.
    const items: any[] = [];
    for (let page = 0; page < 5; page++) {
      url.searchParams.set("page", String(page));
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error(`Ticketmaster returned ${response.status}`);
      const json = await response.json();
      items.push(...(json?._embedded?.events || []));
      if (page + 1 >= (json?.page?.totalPages ?? 0)) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    const now = new Date().toISOString();
    const db = adminDb();
    const rows = new Map<string, Record<string, unknown>>();
    const cancelledIds: string[] = [];
    for (const e of items) {
      const venue = e?._embedded?.venues?.[0];
      const localDate = e?.dates?.start?.dateTime || (e?.dates?.start?.localDate ? `${e.dates.start.localDate}T${e.dates.start.localTime || "20:00:00"}` : null);
      if (!localDate) continue;
      const cancelled = e?.dates?.status?.code === "cancelled";
      const eventDate = new Date(localDate);
      if (Number.isNaN(eventDate.getTime())) continue;
      if (cancelled) { cancelledIds.push(e.id); continue; }
      if (eventDate.toISOString() < now) continue;
      const price = e?.priceRanges?.[0];
      // Only trust an explicit numeric minimum-age field. legalAgeEnforced is
      // a flag, not an age, so it must never be interpreted as "18+".
      const ageCandidate = e?.ageRestrictions?.minimumAge ?? e?.ageRestrictions?.ageLimit;
      // Also trust wording such as "18+" in the event's own name or notes.
      const saysAdult = /\b(18\s*\+|over[- ]18s)/i.test(`${e.name} ${e.info || ""} ${e.pleaseNote || ""}`);
      const rawAge = Number.isInteger(Number(ageCandidate)) && ageCandidate !== null && ageCandidate !== undefined
        ? Number(ageCandidate) : saysAdult ? 18 : null;
      const area = areaFor([venue?.name, venue?.city?.name, venue?.address?.line1].filter(Boolean).join(" "));
      const row = {
        source: "ticketmaster", external_id: e.id, name: e.name,
        description: e.info || e.pleaseNote || null, start_at: new Date(localDate).toISOString(),
        venue: venue?.name || null, area, category: classify(e),
        price_min: price?.min ?? null, price_max: price?.max ?? null,
        currency: price?.currency || "GBP", is_free: price?.min === 0 && price?.max === 0,
        age_min: rawAge, age_label: rawAge ? `${rawAge}+` : "Check with organiser",
        ticket_url: e.url || null, image_url: e.images?.find((i: any) => i.ratio === "16_9")?.url || e.images?.[0]?.url || null,
        status: "active", updated_at: new Date().toISOString()
      };
      rows.set(e.id, row);
    }
    // Save in batches, and report a failure instead of skipping it silently.
    const all = [...rows.values()];
    for (let start = 0; start < all.length; start += 200) {
      const { error } = await db.from("events").upsert(all.slice(start, start + 200), { onConflict: "source,external_id" });
      if (error) throw new Error(`Saving events failed: ${error.message}`);
    }
    for (let start = 0; start < cancelledIds.length; start += 100) {
      const { error } = await db.from("events").update({ status: "cancelled", updated_at: now })
        .eq("source", "ticketmaster").in("external_id", cancelledIds.slice(start, start + 100));
      if (error) throw new Error(`Cancelling events failed: ${error.message}`);
    }
    // The public view hides past and cancelled events by status and date.
    // is_visible is left alone so that an admin's Hide choice survives imports.
    await db.from("events").update({ status: "past" }).or(`end_at.lt.${now},and(end_at.is.null,start_at.lt.${now})`);
    return NextResponse.json({ ok: true, received: items.length, imported: all.length, hiddenPast: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Import failed" }, { status: 500 });
  }
}
