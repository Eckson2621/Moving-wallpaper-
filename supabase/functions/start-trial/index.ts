import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
async function sha256(value:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(d)).map(b=>b.toString(16).padStart(2,"0")).join("")}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),pub=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),secret=Deno.env.get("SUPABASE_SECRET_KEY")??Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!pub||!secret)return reply({error:"server_configuration_error"},500);
 const auth=req.headers.get("Authorization");if(!auth?.startsWith("Bearer "))return reply({error:"unauthorized"},401);
 const uc=createClient(url,pub,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
 const {data:u,error:ue}=await uc.auth.getUser();if(ue||!u.user)return reply({error:"invalid_session"},401);
 let body:{platform?:string;device_token?:string;app_version?:string};try{body=await req.json()}catch{return reply({error:"invalid_json"},400)}
 if(!["android","ios","web"].includes(body.platform??""))return reply({error:"invalid_platform"},400);
 const token=typeof body.device_token==="string"?body.device_token.trim():"";if(token.length<16||token.length>256)return reply({error:"valid_device_token_required"},400);
 const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:restriction,error:restrictionError}=await db.from("account_restrictions").select("is_suspended").eq("user_id",u.user.id).maybeSingle();
 if(restrictionError)return reply({error:"account_status_check_failed"},500);
 if(restriction?.is_suspended)return reply({error:"account_suspended"},403);
 const userId=u.user.id,deviceHash=await sha256("mamu-v1:"+body.platform+":"+token);
 const {data:existing}=await db.from("device_profiles").select("user_id,trial_started_at,trial_ends_at,platform").eq("user_id",userId).maybeSingle();
 if(existing?.trial_started_at){
  await db.from("device_profiles").update({last_seen_at:new Date().toISOString()}).eq("user_id",userId);
  const active=!!existing.trial_ends_at&&new Date(existing.trial_ends_at).getTime()>Date.now();
  return reply({status:active?"trial_active":"trial_expired",trial_started_at:existing.trial_started_at,trial_ends_at:existing.trial_ends_at,trial_plan:"mamu_trial",new_trial:false});
 }
 const {data:used}=await db.from("device_profiles").select("user_id,trial_ends_at").eq("device_hash",deviceHash).maybeSingle();
 if(used&&used.user_id!==userId)return reply({status:"trial_already_used_on_device",trial_ends_at:used.trial_ends_at,new_trial:false},409);
 const {data:cfg}=await db.from("app_settings").select("value").eq("key","trial_days").maybeSingle();
 const days=Number(cfg?.value??14),trialDays=Number.isFinite(days)&&days>=1&&days<=365?days:14;
 const start=new Date(),end=new Date(start.getTime()+trialDays*86400000);
 const row={user_id:userId,device_hash:deviceHash,platform:body.platform,app_version:(body.app_version??"").slice(0,32),trial_started_at:start.toISOString(),trial_ends_at:end.toISOString(),trial_plan:"pro",trial_consumed_at:start.toISOString(),last_seen_at:start.toISOString()};
 const result=existing
  ? await db.from("device_profiles").update(row).eq("user_id",userId)
  : await db.from("device_profiles").insert(row);
 if(result.error)return reply({error:"pro_trial_could_not_start",detail:result.error.message},409);
 return reply({status:"trial_active",trial_started_at:start.toISOString(),trial_ends_at:end.toISOString(),trial_days:trialDays,trial_plan:"pro",new_trial:true},201);
});