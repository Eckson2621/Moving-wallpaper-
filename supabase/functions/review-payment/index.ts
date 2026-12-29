import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 const auth=req.headers.get("Authorization");
 if(!url||!anon||!service||!auth?.startsWith("Bearer "))return reply({error:"unauthorized"},401);
 const userClient=createClient(url,anon,{auth:{persistSession:false},global:{headers:{Authorization:auth}}});
 const {data:{user},error:userError}=await userClient.auth.getUser();
 if(userError||!user)return reply({error:"invalid_session"},401);
 const admin=createClient(url,service,{auth:{persistSession:false}});
 const {data:role}=await admin.from("admin_roles").select("role").eq("user_id",user.id).maybeSingle();
 if(!role||!["super_admin","finance_admin"].includes(role.role))return reply({error:"forbidden"},403);
 let body:{payment_id?:string;decision?:string;review_note?:string};
 try{body=await req.json()}catch{return reply({error:"invalid_json"},400)}
 if(!body.payment_id||!["confirm","reject"].includes(body.decision??""))return reply({error:"invalid_request"},400);
 const {data,error}=await admin.rpc("review_mamu_payment",{p_payment_id:body.payment_id,p_decision:body.decision,p_reviewer:user.id,p_review_note:String(body.review_note??"").slice(0,500)||null});
 if(error)return reply({error:error.message.includes("payment_already_reviewed")?"already_reviewed":"review_failed"},409);
 return reply({status:"reviewed",result:data?.[0]??data});
});
