import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/supabase-public";

export function adminDb() {
  const url = SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Missing Supabase server environment variables.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function isAdmin(request: Request) {
  const expected = process.env.ADMIN_SECRET;
  const supplied = request.headers.get("x-admin-secret");
  return Boolean(expected && supplied && supplied === expected);
}
