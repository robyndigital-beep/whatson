import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/server";
import { importPlaces } from "@/lib/places";
import { importWebEvents } from "@/lib/web-events";

export const maxDuration = 60;

export async function POST(request: Request) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  try {
    const { job } = await request.json();
    if (job === "places") {
      const { places, websites } = await importPlaces();
      return NextResponse.json({ message: `Imported ${places} places and found ${websites} websites.` });
    }
    if (job === "web") {
      const results = await importWebEvents();
      const found = results.filter((r) => r.result.endsWith("upcoming events")).length;
      return NextResponse.json({ message: `Checked ${results.length} websites; ${found} had events.` });
    }
    return NextResponse.json({ error: "Unknown job" }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Import failed" }, { status: 500 });
  }
}
