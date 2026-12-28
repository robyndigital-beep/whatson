import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/server";
import { importPlaces } from "@/lib/places";
import { importWebEvents } from "@/lib/web-events";

export const maxDuration = 60;

export async function POST(request: Request) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  try {
    const { job } = await request.json();
    if (job === "places") return NextResponse.json({ message: `Imported ${await importPlaces()} places.` });
    if (job === "web") {
      const results = await importWebEvents();
      return NextResponse.json({ message: `Checked ${results.length} websites.` });
    }
    return NextResponse.json({ error: "Unknown job" }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Import failed" }, { status: 500 });
  }
}
