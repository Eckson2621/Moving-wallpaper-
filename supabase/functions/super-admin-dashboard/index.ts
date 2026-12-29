import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),pub=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),secret=Deno.env.get("SUPABASE_SECRET_KEY")??Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!pub||!secret)return reply({error:"server_configuration_error"},500);
 const auth=req.headers.get("Authorization");if(!auth?.startsWith("Bearer "))return reply({error:"unauthorized"},401);
 const uc=createClient(url,pub,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
 const {data:u,error:ue}=await uc.auth.getUser();if(ue||!u.user||u.user.is_anonymous)return reply({error:"permanent_admin_identity_required"},401);
 const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:role}=await db.from("admin_roles").select("role").eq("user_id",u.user.id).maybeSingle();
 if(role?.role!=="super_admin")return reply({error:"super_admin_required"},403);
 const [devices,subs,payments,users]=await Promise.all([
  db.from("device_profiles").select("user_id,platform,app_version,trial_started_at,trial_ends_at,created_at,last_seen_at").order("last_seen_at",{ascending:false}).limit(1000),
  db.from("subscriptions").select("id,user_id,plan_code,amount_tzs,status,starts_at,ends_at,created_at").order("created_at",{ascending:false}).limit(1000),
  db.from("payment_records").select("id,user_id,subscription_id,amount_tzs,currency,provider,provider_reference,payer_phone,status,submitted_at,reviewed_at,review_note").order("submitted_at",{ascending:false}).limit(1000),
  db.auth.admin.listUsers({page:1,perPage:1000})
 ]);
 if(devices.error||subs.error||payments.error||users.error)return reply({error:"dashboard_query_failed"},500);
 const emails=new Map((users.data.users??[]).map(x=>[x.id,x.email??null]));
 const decorate=(rows:any[])=>rows.map(x=>({...x,email:emails.get(x.user_id)??null}));
 const now=Date.now();
 const active=subs.data.filter(x=>x.status==="active"&&(x.plan_code==="pro_lifetime"&&!x.ends_at||!!x.ends_at&&new Date(x.ends_at).getTime()>now));
 return reply({
  summary:{registered_devices:devices.data.length,active_subscriptions:active.length,pending_payments:payments.data.filter(x=>x.status==="pending").length,confirmed_payments:payments.data.filter(x=>x.status==="confirmed").length},
  devices:decorate(devices.data),subscriptions:decorate(subs.data),payments:decorate(payments.data)
 });
});