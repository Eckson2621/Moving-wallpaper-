import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json({ error: "server_configuration_error" }, 500);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);

  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ error: "invalid_session" }, 401);

  let body: { platform?: string; device_token?: string; app_version?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const platform = body.platform;
  if (!platform || !["android", "ios", "web"].includes(platform)) return json({ error: "invalid_platform" }, 400);
  const deviceToken = typeof body.device_token === "string" ? body.device_token.trim() : "";
  if (deviceToken.length > 256) return json({ error: "invalid_device_token" }, 400);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const userId = userData.user.id;
  const { data: existing } = await admin.from("device_profiles")
    .select("trial_started_at,trial_ends_at,platform")
    .eq("user_id", userId).maybeSingle();

  if (existing) {
    await admin.from("device_profiles").update({ last_seen_at: new Date().toISOString() }).eq("user_id", userId);
    const endsAt = existing.trial_ends_at ? new Date(existing.trial_ends_at) : null;
    return json({
      status: endsAt && endsAt.getTime() > Date.now() ? "trial_active" : "trial_expired",
      trial_started_at: existing.trial_started_at,
      trial_ends_at: existing.trial_ends_at,
      platform: existing.platform,
      new_trial: false,
    });
  }

  const tokenMaterial = deviceToken || `mamu-user:${userId}`;
  const deviceHash = await sha256(`mamu-v1:${platform}:${tokenMaterial}`);
  const { data: usedDevice } = await admin.from("device_profiles")
    .select("user_id,trial_ends_at").eq("device_hash", deviceHash).maybeSingle();
  if (usedDevice && usedDevice.user_id !== userId) {
    return json({ status: "trial_already_used_on_device", trial_ends_at: usedDevice.trial_ends_at, new_trial: false }, 409);
  }

  const { data: setting } = await admin.from("app_settings").select("value").eq("key", "trial_days").maybeSingle();
  const configuredDays = Number(setting?.value ?? 7);
  const trialDays = Number.isFinite(configuredDays) && configuredDays >= 1 && configuredDays <= 30 ? configuredDays : 7;
  const startedAt = new Date();
  const endsAt = new Date(startedAt.getTime() + trialDays * 24 * 60 * 60 * 1000);

  const { error: insertError } = await admin.from("device_profiles").insert({
    user_id: userId,
    device_hash: deviceHash,
    platform,
    app_version: typeof body.app_version === "string" ? body.app_version.slice(0, 32) : null,
    trial_started_at: startedAt.toISOString(),
    trial_ends_at: endsAt.toISOString(),
    last_seen_at: startedAt.toISOString(),
  });
  if (insertError) {
    const { data: raced } = await admin.from("device_profiles")
      .select("trial_started_at,trial_ends_at,platform").eq("user_id", userId).maybeSingle();
    if (raced) return json({ status: "trial_active", trial_started_at: raced.trial_started_at, trial_ends_at: raced.trial_ends_at, platform: raced.platform, new_trial: false });
    return json({ error: "trial_issue_failed" }, 409);
  }

  return json({
    status: "trial_active",
    trial_started_at: startedAt.toISOString(),
    trial_ends_at: endsAt.toISOString(),
    trial_days: trialDays,
    platform,
    new_trial: true,
  }, 201);
});
