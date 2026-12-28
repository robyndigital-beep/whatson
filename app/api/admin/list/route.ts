import { NextResponse } from "next/server";
import { adminDb, isAdmin } from "@/lib/server";
export async function GET(request: Request) {
  if (!isAdmin(request)) return NextResponse.json({error:"Unauthorised"},{status:401});
  // Upcoming events only, read in pages so none drop off the list.
  const db=adminDb(), now=new Date().toISOString(), data:unknown[]=[];
  for(let from=0;;from+=1000){
    const {data:page,error}=await db.from("events").select("id,name,start_at,area,is_visible,source").or(`start_at.gte.${now},end_at.gte.${now}`).order("start_at",{ascending:true}).order("id").range(from,from+999);
    if(error)return NextResponse.json({error:"Could not load events"},{status:500});
    data.push(...page);
    if(page.length<1000)break;
  }
  return NextResponse.json(data);
}
