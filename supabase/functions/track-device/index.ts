import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
async function hash(value:string){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,"0")).join("")}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),pub=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),secret=Deno.env.get("SUPABASE_SECRET_KEY")??Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!pub||!secret)return reply({error:"server_configuration_error"},500);
 const auth=req.headers.get("Authorization");if(!auth?.startsWith("Bearer "))return reply({error:"unauthorized"},401);
 const uc=createClient(url,pub,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
 const {data:u,error:ue}=await uc.auth.getUser();if(ue||!u.user)return reply({error:"invalid_session"},401);
 let body:{platform?:string;device_token?:string;app_version?:string;timezone_name?:string};try{body=await req.json()}catch{return reply({error:"invalid_json"},400)}
 if(!["android","ios","web"].includes(body.platform??""))return reply({error:"invalid_platform"},400);
 const token=typeof body.device_token==="string"?body.device_token.trim():"";if(token.length<16||token.length>256)return reply({error:"valid_device_token_required"},400);
 const hashValue=await hash("mamu-v1:"+body.platform+":"+token);
 const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:restriction,error:restrictionError}=await db.from("account_restrictions").select("is_suspended").eq("user_id",u.user.id).maybeSingle();
 if(restrictionError)return reply({error:"account_status_check_failed"},500);
 if(restriction?.is_suspended)return reply({error:"account_suspended"},403);
 const {data:used}=await db.from("device_profiles").select("user_id,timezone_name").eq("device_hash",hashValue).maybeSingle();
 if(used&&used.user_id!==u.user.id)return reply({error:"device_already_registered"},409);
 if(used){const {error}=await db.from("device_profiles").update({last_seen_at:new Date().toISOString(),platform:body.platform,app_version:(body.app_version??"").slice(0,32),timezone_name:used.timezone_name??(body.timezone_name??"").slice(0,80)}).eq("user_id",u.user.id);if(error)return reply({error:"device_update_failed"},500)}
 else {const {error}=await db.from("device_profiles").insert({user_id:u.user.id,device_hash:hashValue,platform:body.platform,app_version:(body.app_version??"").slice(0,32),timezone_name:(body.timezone_name??"").slice(0,80),last_seen_at:new Date().toISOString()});if(error)return reply({error:"device_register_failed"},409)}
 return reply({status:"registered",platform:body.platform});
});