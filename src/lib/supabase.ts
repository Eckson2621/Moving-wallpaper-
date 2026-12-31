import { createClient } from "@supabase/supabase-js";

// These are public browser credentials (project URL + publishable key), not service-role secrets.
// Keep the fallback so Cloudflare dashboard builds still connect when Vite variables are omitted.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
  || "https://atxnwuwdvpkatewpgzft.supabase.co";
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()
  || "sb_publishable_gk9zQAkRyFWuVqRe-OS1MA_-xS5Hse5";

export const supabase = url && key
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
