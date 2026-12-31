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
  const { data: restriction, error: restrictionError } = await admin.from("account_restrictions").select("is_suspended").eq("user_id", u.user.id).maybeSingle();
  if (restrictionError) return reply({ error: "account_status_check_failed" }, 500);
  if (restriction?.is_suspended) return reply({ error: "account_suspended" }, 403);
 const {data:role}=await admin.from("admin_roles").select("role").eq("user_id",u.user.id).maybeSingle();
 if(!["super_admin","finance_admin"].includes(role?.role??""))return reply({error:"finance_admin_required"},403);
 const {data,error}=await admin.rpc("review_mamu_payment",{p_payment_id:body.payment_id,p_decision:body.decision,p_reviewer:u.user.id,p_review_note:(body.review_note??"Mobile money payment verified manually by Super Admin").slice(0,500)});
 if(error)return reply({error:"payment_review_failed",detail:error.message},409);
 const result=data?.[0]??data;
 const {error:auditError}=await admin.from("super_admin_audit_logs").insert({actor_user_id:u.user.id,actor_email:u.user.email??null,action:"payment_"+body.decision,target_type:"payment_record",target_id:body.payment_id,after_data:result,metadata:{review_note:(body.review_note??"").slice(0,500)}});
 if(auditError)console.error("payment audit failed",auditError.message);
 return reply({result});
});