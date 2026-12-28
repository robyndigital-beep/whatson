import { NextResponse } from "next/server";
import { createHash, createHmac } from "crypto";
import { adminDb } from "@/lib/server";

// Several people can share one connection (halls, campus Wi-Fi), so allow a few votes.
const VOTES_PER_CONNECTION = 5;

export async function POST(request: Request) {
  try {
    const { eventId, deviceId } = await request.json();
    if (!eventId || typeof deviceId !== "string" || deviceId.length > 100) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    const deviceHash = createHash("sha256").update(deviceId).digest("hex");
    const db = adminDb();
    const address = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    // Keyed with a server secret, so the stored value can't be matched to an address without it.
    const secret = process.env.CRON_SECRET;
    if (!secret) throw new Error("CRON_SECRET is not set");
    const ipHash = createHmac("sha256", secret).update(address).digest("hex");
    const { count, error: countError } = await db.from("event_votes").select("id", { count: "exact", head: true })
      .eq("event_id", eventId).eq("ip_hash", ipHash).neq("device_hash", deviceHash);
    if (countError) throw countError;
    if ((count ?? 0) >= VOTES_PER_CONNECTION) return NextResponse.json({ error: "Too many votes from this connection" }, { status: 429 });
    const { error } = await db.from("event_votes").upsert({ event_id: eventId, device_hash: deviceHash, ip_hash: ipHash }, { onConflict: "event_id,device_hash", ignoreDuplicates: true });
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Could not record vote" }, { status: 500 }); }
}
export async function DELETE(request: Request) {
  try {
    const { eventId, deviceId } = await request.json();
    if (!eventId || typeof deviceId !== "string" || deviceId.length > 100) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    const deviceHash = createHash("sha256").update(deviceId).digest("hex");
    const { error } = await adminDb().from("event_votes").delete().eq("event_id", eventId).eq("device_hash", deviceHash);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Could not undo vote" }, { status: 500 }); }
}
