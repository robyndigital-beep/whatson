import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { adminDb } from "@/lib/server";

export async function POST(request: Request) {
  try {
    const { eventId, deviceId } = await request.json();
    if (!eventId || typeof deviceId !== "string" || deviceId.length > 100) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    const deviceHash = createHash("sha256").update(deviceId).digest("hex");
    const db = adminDb();
    const { error } = await db.from("event_votes").upsert({ event_id: eventId, device_hash: deviceHash }, { onConflict: "event_id,device_hash", ignoreDuplicates: true });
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
