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
 const {data:u,error:ue}=await userClient.auth.getUser();if(ue||!u.user)return reply({error:"invalid_session"},401);
 let body:{plan_code?:string;payer_phone?:string;provider_reference?:string};
 try{body=await req.json()}catch{return reply({error:"invalid_json"},400)}
 const plan=body.plan_code;
 const amounts:Record<string,number>={pro_monthly:3500,pro_yearly:25000,pro_lifetime:65000};
 const amount=plan?amounts[plan]:undefined;if(!amount)return reply({error:"invalid_plan"},400);
 const phone=typeof body.payer_phone==="string"?body.payer_phone.trim():"";
 const reference=typeof body.provider_reference==="string"?body.provider_reference.trim().slice(0,120):"";
 if(!/^\+?[0-9]{9,15}$/.test(phone))return reply({error:"valid_payer_phone_required"},400);
 if(reference.length<4)return reply({error:"payment_transaction_reference_required"},400);
 const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:restriction,error:restrictionError}=await admin.from("account_restrictions").select("is_suspended").eq("user_id",u.user.id).maybeSingle();
 if(restrictionError)return reply({error:"account_status_check_failed"},500);
 if(restriction?.is_suspended)return reply({error:"account_suspended"},403);
 const {data:cfg}=await admin.from("app_settings").select("value").eq("key","payment_instructions").maybeSingle();
 const payment=cfg?.value as {enabled?:boolean;provider?:string;recipient_name?:string;recipient_number?:string;instructions?:string}|null;
 if(!payment?.enabled||!payment.recipient_number)return reply({error:"manual_payment_not_configured"},503);
 const {data:pending}=await admin.from("payment_records").select("id").eq("user_id",u.user.id).eq("status","pending").limit(1);
 if(pending?.length)return reply({error:"pending_payment_exists",payment_id:pending[0].id},409);
 const {data:sub,error:se}=await admin.from("subscriptions").insert({user_id:u.user.id,plan_code:plan,amount_tzs:amount,status:"pending",starts_at:null,ends_at:null}).select("id").single();
 if(se||!sub)return reply({error:"subscription_request_failed"},500);
 const {data:record,error:pe}=await admin.from("payment_records").insert({user_id:u.user.id,subscription_id:sub.id,amount_tzs:amount,currency:"TZS",provider:payment.provider??"Mobile Money",payer_phone:phone,provider_reference:reference,status:"pending"}).select("id,submitted_at").single();
 if(pe||!record){await admin.from("subscriptions").delete().eq("id",sub.id);return reply({error:"payment_request_failed"},500)}
 return reply({status:"pending",payment_id:record.id,subscription_id:sub.id,plan_code:plan,amount_tzs:amount,currency:"TZS",submitted_at:record.submitted_at,recipient_name:payment.recipient_name??"",recipient_number:payment.recipient_number,provider:payment.provider??"Mobile Money",instructions:payment.instructions??""},201);
});