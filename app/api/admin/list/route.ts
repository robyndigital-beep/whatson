import { NextResponse } from "next/server";
import { adminDb, isAdmin } from "@/lib/server";
export async function GET(request: Request) {
  if (!isAdmin(request)) return NextResponse.json({error:"Unauthorised"},{status:401});
  const {data,error}=await adminDb().from("events").select("id,name,start_at,area,is_visible,source").order("start_at",{ascending:true}).limit(250);
  if(error)return NextResponse.json({error:"Could not load events"},{status:500});
  return NextResponse.json(data);
}
