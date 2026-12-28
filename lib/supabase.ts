import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/lib/supabase-public";

export const supabase: SupabaseClient | null = createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
