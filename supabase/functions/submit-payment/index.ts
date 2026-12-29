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
 let body:{plan_code?:string;payer_phone?:string;provider_reference?:string};
 try{body=await req.json()}catch{return reply({error:"invalid_json"},400)}
 const plan=body.plan_code,phone=String(body.payer_phone??"").trim(),reference=String(body.provider_reference??"").trim();
 if(!["monthly","yearly"].includes(plan??""))return reply({error:"invalid_plan"},400);
 if(!/^\+?[0-9]{9,15}$/.test(phone))return reply({error:"invalid_phone"},400);
 if(reference.length<5||reference.length>100)return reply({error:"invalid_payment_reference"},400);
 const admin=createClient(url,service,{auth:{persistSession:false}});
 const {data,error}=await admin.rpc("create_mamu_payment_request",{p_user_id:user.id,p_plan_code:plan,p_payer_phone:phone,p_provider_reference:reference});
 if(error){const code=error.message.includes("payments_not_enabled")?"payments_not_enabled":error.message.includes("duplicate key")?"duplicate_reference":"payment_request_failed";return reply({error:code},code==="payments_not_enabled"?403:409)}
 return reply({status:"pending_review",request:data?.[0]??data},201);
});
