import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY");
  if (!url || !anon || !service) return reply({ error: "server_configuration_error" }, 500);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply({ error: "unauthorized" }, 401);
  const userClient = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user || userData.user.is_anonymous) return reply({ error: "permanent_admin_identity_required" }, 401);

  const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: restriction, error: restrictionError } = await db.from("account_restrictions").select("is_suspended").eq("user_id", userData.user.id).maybeSingle();
  if (restrictionError) return reply({ error: "account_status_check_failed" }, 500);
  if (restriction?.is_suspended) return reply({ error: "account_suspended" }, 403);
  const { data: role, error: roleError } = await db.from("admin_roles").select("role").eq("user_id", userData.user.id).maybeSingle();
  if (roleError || !["super_admin", "content_admin"].includes(role?.role ?? "")) return reply({ error: "content_admin_required" }, 403);

  // Fixed, reviewed NASA SVS asset. The source page states that SVS visualizations are public domain unless individually noted.
  const slug = "nasa-spinning-earth-clouds-night-lights";
  const videoUrl = "https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a005500/a005570/Earth_wAtmos_spin_02_1080p60.mp4";
  const posterUrl = "https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a005500/a005570/Earth_wAtmos_spin_02-01000-preview.jpg";
  const sourceUrl = "https://svs.gsfc.nasa.gov/5570";
  const sourceNotes = "NASA Scientific Visualization Studio #5570, Kel Elkins (USRA), released 2025-07-21. NASA SVS states its visualizations are public domain unless otherwise noted. Visual asset imported without soundtrack. Source: " + sourceUrl;

  const { data: existing } = await db.from("wallpapers").select("id").eq("slug", slug).maybeSingle();
  if (existing) return reply({ status: "already_imported", wallpaper_id: existing.id, is_published: false });

  const [videoHead, posterHead] = await Promise.all([fetch(videoUrl, { method: "HEAD" }), fetch(posterUrl, { method: "HEAD" })]);
  if (!videoHead.ok || !posterHead.ok) return reply({ error: "nasa_asset_unavailable", video_status: videoHead.status, poster_status: posterHead.status }, 502);
  const videoLength = Number(videoHead.headers.get("content-length") ?? 0);
  const posterLength = Number(posterHead.headers.get("content-length") ?? 0);
  if (!videoLength || videoLength > 50 * 1024 * 1024 || !posterLength || posterLength > 5 * 1024 * 1024) {
    return reply({ error: "asset_size_not_allowed", video_bytes: videoLength, poster_bytes: posterLength }, 413);
  }

  const [videoResponse, posterResponse] = await Promise.all([fetch(videoUrl), fetch(posterUrl)]);
  if (!videoResponse.ok || !posterResponse.ok) return reply({ error: "nasa_download_failed" }, 502);
  const [videoBytes, posterBytes] = await Promise.all([videoResponse.arrayBuffer(), posterResponse.arrayBuffer()]);
  if (videoBytes.byteLength > 50 * 1024 * 1024 || posterBytes.byteLength > 5 * 1024 * 1024) return reply({ error: "asset_size_not_allowed" }, 413);

  const videoPath = `${slug}/original.mp4`;
  const posterPath = `${slug}/poster.jpg`;
  const videoUpload = await db.storage.from("mamu-motion").upload(videoPath, new Uint8Array(videoBytes), { contentType: "video/mp4", upsert: false });
  if (videoUpload.error) return reply({ error: "video_storage_upload_failed", detail: videoUpload.error.message }, 500);
  const posterUpload = await db.storage.from("mamu-posters").upload(posterPath, new Uint8Array(posterBytes), { contentType: "image/jpeg", upsert: false });
  if (posterUpload.error) {
    await db.storage.from("mamu-motion").remove([videoPath]);
    return reply({ error: "poster_storage_upload_failed", detail: posterUpload.error.message }, 500);
  }

  const { data: category, error: categoryError } = await db.from("wallpaper_categories").select("id").eq("slug", "nature").maybeSingle();
  if (categoryError || !category) {
    await Promise.all([db.storage.from("mamu-motion").remove([videoPath]), db.storage.from("mamu-posters").remove([posterPath])]);
    return reply({ error: "nature_category_missing" }, 500);
  }
  const publicPoster = db.storage.from("mamu-posters").getPublicUrl(posterPath).data.publicUrl;
  const { data: wallpaper, error: insertError } = await db.from("wallpapers").insert({
    category_id: category.id,
    slug,
    title: "Dunia Inayozunguka",
    description: "Dunia ikizunguka ikiwa na mawingu, angahewa na mwanga wa miji usiku. Picha ya mwendo ya NASA.",
    preview_url: publicPoster,
    poster_url: publicPoster,
    asset_path: videoPath,
    content_type: "video",
    supported_platforms: ["android", "ios", "web"],
    is_call_theme: false,
    is_premium: false,
    is_published: false,
    sort_order: 1,
    mood_tags: ["NASA", "Earth", "Nature", "Space", "Night lights"],
    scene_type: "nature",
    motion_mode: "loop",
    loop_duration_seconds: 30,
    is_dynamic: false,
    editorial_note: "NASA public-domain visualization. Imported as a starter motion wallpaper; review crop/loop before publishing.",
    source_notes: sourceNotes,
  }).select("id").single();
  if (insertError || !wallpaper) {
    await Promise.all([db.storage.from("mamu-motion").remove([videoPath]), db.storage.from("mamu-posters").remove([posterPath])]);
    return reply({ error: "wallpaper_record_failed", detail: insertError?.message }, 500);
  }

  const { error: variantError } = await db.from("wallpaper_motion_variants").insert({
    wallpaper_id: wallpaper.id,
    variant_code: "default_loop",
    asset_path: videoPath,
    poster_path: posterPath,
    motion_type: "video",
    time_windows: [],
    weather_conditions: [],
    region_codes: [],
    priority: 0,
    is_active: true,
  });
  if (variantError) {
    await db.from("wallpapers").delete().eq("id", wallpaper.id);
    await Promise.all([db.storage.from("mamu-motion").remove([videoPath]), db.storage.from("mamu-posters").remove([posterPath])]);
    return reply({ error: "motion_variant_failed", detail: variantError.message }, 500);
  }

  return reply({ status: "imported_as_draft", wallpaper_id: wallpaper.id, title: "Dunia Inayozunguka", video_bytes: videoBytes.byteLength, poster_bytes: posterBytes.byteLength, source: sourceUrl, published: false });
});