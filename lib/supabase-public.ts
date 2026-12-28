// Public by design: both values are sent to every visitor's browser, and the
// database only lets this key read. Server secrets never belong in this file.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://ebfyuoukymkemkfxslgt.supabase.co";
export const SUPABASE_PUBLIC_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_JBDA4ZU7Q0ZMS0cF3DTVNg_cIXZdDNA";
