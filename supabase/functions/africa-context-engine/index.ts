import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const regions = new Set(["east","west","north","central","south"]);
const countryRegion: Record<string,string> = {
  TZ:"east",KE:"east",UG:"east",RW:"east",BI:"east",ET:"east",SO:"east",DJ:"east",ER:"east",
  NG:"west",GH:"west",SN:"west",CI:"west",GM:"west",GN:"west",SL:"west",LR:"west",TG:"west",BJ:"west",BF:"west",ML:"west",NE:"west",MR:"west",CV:"west",
  EG:"north",MA:"north",DZ:"north",TN:"north",LY:"north",SD:"north",
  CD:"central",CG:"central",GA:"central",CM:"central",CF:"central",TD:"central",GQ:"central",AO:"central",
  ZA:"south",NA:"south",BW:"south",ZM:"south",ZW:"south",MZ:"south",MW:"south",LS:"south",SZ:"south"
};
const timezoneCountry: Record<string,string> = {
  "Africa/Dar_es_Salaam":"TZ","Africa/Nairobi":"KE","Africa/Kampala":"UG","Africa/Kigali":"RW","Africa/Bujumbura":"BI",
  "Africa/Addis_Ababa":"ET","Africa/Mogadishu":"SO","Africa/Djibouti":"DJ","Africa/Khartoum":"SD",
  "Africa/Lagos":"NG","Africa/Accra":"GH","Africa/Dakar":"SN","Africa/Abidjan":"CI","Africa/Bamako":"ML",
  "Africa/Lome":"TG","Africa/Niamey":"NE","Africa/Conakry":"GN","Africa/Freetown":"SL","Africa/Monrovia":"LR",
  "Africa/Cairo":"EG","Africa/Tunis":"TN","Africa/Tripoli":"LY","Africa/Algiers":"DZ","Africa/Casablanca":"MA",
  "Africa/Johannesburg":"ZA","Africa/Windhoek":"NA","Africa/Gaborone":"BW","Africa/Maputo":"MZ","Africa/Harare":"ZW",
  "Africa/Lusaka":"ZM","Africa/Lubumbashi":"CD","Africa/Kinshasa":"CD","Africa/Brazzaville":"CG","Africa/Libreville":"GA",
  "Africa/Douala":"CM","Africa/Bangui":"CF","Africa/Ndjamena":"TD","Africa/Luanda":"AO","Africa/Blantyre":"MW"
};
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY");
  if (!url || !anon || !secret) return json({ error: "server_configuration_error" }, 500);
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);
  const userClient = createClient(url, anon, { auth: { persistSession: false }, global: { headers: { Authorization: authorization } } });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json({ error: "unauthorized" }, 401);
  const input = await req.json().catch(() => ({}));
  const timezone = typeof input.timezone_name === "string" ? input.timezone_name.slice(0,80) : "";
  const suppliedCountry = typeof input.country_code === "string" ? input.country_code.toUpperCase().slice(0,2) : "";
  const country = /^[A-Z]{2}$/.test(suppliedCountry) ? suppliedCountry : (timezoneCountry[timezone] ?? "");
  const suppliedRegion = typeof input.region_slug === "string" ? input.region_slug : "";
  const region = regions.has(suppliedRegion) ? suppliedRegion : (countryRegion[country] ?? "");
  const source = input.location_source === "coarse_geolocation" ? "coarse_geolocation" : "timezone";
  const locality = typeof input.locality_label === "string" ? input.locality_label.trim().slice(0,80) : null;
  const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: restriction, error: restrictionError } = await db.from("account_restrictions").select("is_suspended").eq("user_id", authData.user.id).maybeSingle();
  if (restrictionError) return json({ error: "account_status_check_failed" }, 500);
  if (restriction?.is_suspended) return json({ error: "account_suspended" }, 403);

  const preference = {
    user_id: authData.user.id,
    country_code: country || null,
    region_slug: region || null,
    locality_label: locality,
    location_source: source,
    location_consent: source === "coarse_geolocation" ? input.location_consent === true : false,
    consented_at: source === "coarse_geolocation" && input.location_consent === true ? new Date().toISOString() : null,
    last_context_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  const { error: prefError } = await db.from("user_context_preferences").upsert(preference, { onConflict: "user_id" });
  if (prefError) return json({ error: "context_preference_save_failed", detail: prefError.message }, 500);

  let query = db.from("africa_context_items")
    .select("id,slug,title,summary,body,content_kind,country_codes,region_slug,locality_label,tags,source_name,source_url,priority,is_featured,verified_at,valid_until")
    .eq("editorial_status","published")
    .or("valid_until.is.null,valid_until.gt." + new Date().toISOString())
    .order("priority",{ascending:true})
    .order("verified_at",{ascending:false})
    .limit(40);
  const { data: allItems, error: itemsError } = await query;
  if (itemsError) return json({ error: "context_items_unavailable", detail: itemsError.message }, 500);
  const items = (allItems ?? []).map((item:any) => {
    const countryMatch = !!country && (item.country_codes ?? []).includes(country);
    const regionMatch = !!region && item.region_slug === region;
    const globalMatch = !(item.country_codes?.length) && !item.region_slug;
    const score = (countryMatch ? 1000 : 0) + (regionMatch ? 500 : 0) + (globalMatch ? 100 : 0) + (item.is_featured ? 30 : 0) - Math.min(Number(item.priority ?? 50),100);
    return { ...item, relevance_score: score };
  }).filter((item:any) => item.relevance_score > 0)
    .sort((a:any,b:any) => b.relevance_score - a.relevance_score)
    .slice(0,8);
  const wikiPages: Record<string,string> = {TZ:"Tanzania",KE:"Kenya",UG:"Uganda",RW:"Rwanda",BI:"Burundi",ET:"Ethiopia",SO:"Somalia",NG:"Nigeria",GH:"Ghana",SN:"Senegal",ZA:"South_Africa",EG:"Egypt",MA:"Morocco",CD:"Democratic_Republic_of_the_Congo",ZM:"Zambia",ZW:"Zimbabwe",MZ:"Mozambique",NA:"Namibia",BW:"Botswana",CM:"Cameroon",ML:"Mali"};
  let liveReference: Record<string,unknown> | null = null;
  const wikiTitle = wikiPages[country];
  if (wikiTitle) {
    try {
      const wikiResponse = await fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(wikiTitle), {
        headers: { "Accept": "application/json", "User-Agent": "MAMU-African-Context-Engine/1.0 (location-aware African heritage knowledge feed)" },
        signal: AbortSignal.timeout(4500)
      });
      if (wikiResponse.ok) {
        const wiki = await wikiResponse.json();
        if (wiki?.extract && wiki?.content_urls?.desktop?.page) {
          liveReference = {
            title: wiki.title ?? wikiTitle.replaceAll("_"," "),
            summary: String(wiki.extract).slice(0,900),
            source_name: "Wikipedia",
            source_url: wiki.content_urls.desktop.page,
            source_updated_at: wiki.timestamp ?? null,
            note: "Muhtasari wa marejeo wa moja kwa moja; umeonyeshwa kama chanzo cha ziada, si kama tafsiri ya mwisho ya utamaduni."
          };
        }
      }
    } catch { /* Curated, reviewed context remains available when the live reference is unavailable. */ }
  }
  return json({
    status: "ok",
    location: { country_code: country || null, region_slug: region || null, locality_label: locality, source },
    location_precision: "coarse",
    items,
    live_reference: liveReference,
    generated_at: new Date().toISOString(),
    refresh_after_hours: 24,
    editorial_notice: "Maarifa ya kitamaduni yanawasilishwa kwa muktadha na vyanzo; hakuna jamii moja inayowakilisha Afrika yote."
  });
});