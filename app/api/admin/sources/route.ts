import { NextResponse } from "next/server";
import { adminDb, isAdmin } from "@/lib/server";
import { safeUrl } from "@/lib/web-events";

const unauthorised = () => NextResponse.json({ error: "Unauthorised" }, { status: 401 });

export async function GET(request: Request) {
  if (!isAdmin(request)) return unauthorised();
  const { data, error } = await adminDb().from("event_sources").select("*").order("url");
  if (error) return NextResponse.json({ error: "Could not load websites" }, { status: 500 });
  return NextResponse.json(data);
}
export async function POST(request: Request) {
  if (!isAdmin(request)) return unauthorised();
  const body = await request.json();
  const url = safeUrl(body.url);
  if (!url) return NextResponse.json({ error: "Enter a full https:// address" }, { status: 400 });
  const { error } = await adminDb().from("event_sources")
    .upsert({ url, category: body.category || "Other", age_min: body.age_min ? Number(body.age_min) : null, enabled: true }, { onConflict: "url" });
  if (error) return NextResponse.json({ error: "Could not add website" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
export async function PATCH(request: Request) {
  if (!isAdmin(request)) return unauthorised();
  const { id, enabled } = await request.json();
  if (!id || typeof enabled !== "boolean") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { error } = await adminDb().from("event_sources").update({ enabled }).eq("id", id);
  if (error) return NextResponse.json({ error: "Could not update website" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
