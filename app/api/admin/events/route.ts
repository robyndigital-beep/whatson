import { NextResponse } from "next/server";
import { adminDb, isAdmin } from "@/lib/server";

export async function POST(request: Request) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  try {
    const body = await request.json();
    if (!body.name || !body.start_at) return NextResponse.json({ error: "Name and date are required" }, { status: 400 });
    const payload = {
      name: String(body.name).slice(0, 200), start_at: body.start_at, end_at: body.end_at || null,
      area: body.area || null, venue: body.venue || null, category: body.category || "Other",
      description: body.description || null, price_min: body.price_min === "" ? null : body.price_min,
      price_max: body.price_max === "" ? null : body.price_max, currency: "GBP",
      is_free: Boolean(body.is_free), age_min: body.age_min === "" || body.age_min == null ? null : Number(body.age_min),
      age_label: body.age_min === "" || body.age_min == null ? "Check with organiser" : `${body.age_min}+`,
      ticket_url: body.ticket_url || null, source: "admin", is_visible: true, status: "active"
    };
    const { data, error } = await adminDb().from("events").insert(payload).select("id").single();
    if (error) throw error;
    return NextResponse.json({ ok: true, id: data.id });
  } catch { return NextResponse.json({ error: "Could not add event. Check the fields and database setup." }, { status: 500 }); }
}
export async function PATCH(request: Request) {
  if (!isAdmin(request)) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  try {
    const { id, is_visible } = await request.json();
    if (!id || typeof is_visible !== "boolean") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    const { error } = await adminDb().from("events").update({ is_visible }).eq("id", id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Could not update event" }, { status: 500 }); }
}
