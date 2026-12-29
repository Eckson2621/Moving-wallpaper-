import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),pub=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),secret=Deno.env.get("SUPABASE_SECRET_KEY")??Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!pub||!secret)return reply({error:"server_configuration_error"},500);
 const auth=req.headers.get("Authorization");if(!auth?.startsWith("Bearer "))return reply({error:"unauthorized"},401);
 const userClient=createClient(url,pub,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
 const {data:u,error:ue}=await userClient.auth.getUser();if(ue||!u.user||u.user.is_anonymous)return reply({error:"permanent_admin_identity_required"},401);
 let body:{payment_id?:string;decision?:string;review_note?:string};try{body=await req.json()}catch{return reply({error:"invalid_json"},400)}
 if(!body.payment_id||!["confirm","reject"].includes(body.decision??""))return reply({error:"payment_id_and_decision_required"},400);
 const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:role}=await admin.from("admin_roles").select("role").eq("user_id",u.user.id).maybeSingle();
 if(role?.role!=="super_admin")return reply({error:"super_admin_required"},403);
 const {data,error}=await admin.rpc("review_mamu_payment",{p_payment_id:body.payment_id,p_decision:body.decision,p_reviewer:u.user.id,p_review_note:(body.review_note??"Mobile money payment verified manually by Super Admin").slice(0,500)});
 if(error)return reply({error:"payment_review_failed",detail:error.message},409);
 return reply({result:data?.[0]??data});
});