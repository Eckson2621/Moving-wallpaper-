import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),pub=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),secret=Deno.env.get("SUPABASE_SECRET_KEY")??Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!pub||!secret)return reply({error:"server_configuration_error"},500);
 const auth=req.headers.get("Authorization");if(!auth?.startsWith("Bearer "))return reply({error:"unauthorized"},401);
 const uc=createClient(url,pub,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
 const {data:u,error}=await uc.auth.getUser();if(error||!u.user)return reply({error:"invalid_session"},401);
 const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:restriction,error:restrictionError}=await db.from("account_restrictions").select("is_suspended").eq("user_id",u.user.id).maybeSingle();
 if(restrictionError)return reply({error:"account_status_check_failed"},500);
 if(restriction?.is_suspended)return reply({error:"account_suspended"},403);
 const {data,error:quotaError}=await db.rpc("reserve_mamu_ai_generation",{p_user_id:u.user.id});
 if(quotaError)return reply({error:"quota_check_failed"},500);
 return reply(data);
});