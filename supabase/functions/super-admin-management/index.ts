import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(x:unknown,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const plans:Record<string,number>={pro_monthly:3500,pro_yearly:25000,pro_lifetime:65000};
const date=(x:unknown)=>{if(typeof x!=="string"||!Number.isFinite(Date.parse(x)))throw new Error("invalid_date");return new Date(x).toISOString()};
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors}); if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY"),secret=Deno.env.get("SUPABASE_SECRET_KEY")??Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),auth=req.headers.get("Authorization");
 if(!url||!key||!secret||!auth?.startsWith("Bearer "))return reply({error:"unauthorized"},401);
 const uc=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:auth}}});
 const {data:ad,error:ae}=await uc.auth.getUser();const actor=ad.user;
 if(ae||!actor||actor.is_anonymous)return reply({error:"permanent_admin_identity_required"},401);
 const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:ar}=await db.from("admin_roles").select("role").eq("user_id",actor.id).maybeSingle();
 if(ar?.role!=="super_admin")return reply({error:"super_admin_required"},403);
 let b:Record<string,any>;try{b=await req.json()}catch{return reply({error:"invalid_json"},400)}
 const audit=async(action:string,type:string,id:string|null,before:unknown=null,after:unknown=null,metadata:unknown={})=>{
  const {error}=await db.from("super_admin_audit_logs").insert({actor_user_id:actor.id,actor_email:actor.email??null,action,target_type:type,target_id:id,before_data:before,after_data:after,metadata});
  if(error)console.error("audit failure",error.message);
 };
 const getUser=async(id:string)=>{const {data,error}=await db.auth.admin.getUserById(id);if(error||!data.user)throw new Error("user_not_found");return data.user};
 try{
  if(b.action==="users_list"){
   const page=Math.max(1,Number(b.page)||1),size=Math.max(10,Math.min(100,Number(b.per_page)||25)),q=String(b.query??"").trim().toLowerCase();let users:any[]=[];
   if(q&&/^[0-9a-f-]{36}$/i.test(q)){const {data,error}=await db.auth.admin.getUserById(q);if(error)return reply({error:"lookup_failed"},500);if(data.user)users=[data.user]}
   else if(q){for(let p=1;p<=100;p++){const {data,error}=await db.auth.admin.listUsers({page:p,perPage:1000});if(error)return reply({error:"user_list_failed"},500);const batch=data.users??[];users.push(...batch.filter(u=>(u.email??"").toLowerCase().includes(q)||u.id.toLowerCase().includes(q)));if(batch.length<1000)break}users.sort((a,b)=>(b.created_at??"").localeCompare(a.created_at??""));users=users.slice((page-1)*size,page*size)}
   else{const {data,error}=await db.auth.admin.listUsers({page,perPage:size});if(error)return reply({error:"user_list_failed"},500);users=data.users??[]}
   const ids=users.map(u=>u.id);
   const [d,s,p,r]=ids.length?await Promise.all([db.from("device_profiles").select("*").in("user_id",ids),db.from("subscriptions").select("*").in("user_id",ids).order("created_at",{ascending:false}),db.from("payment_records").select("id,user_id,amount_tzs,status,submitted_at,reviewed_at").in("user_id",ids).order("submitted_at",{ascending:false}),db.from("admin_roles").select("user_id,role").in("user_id",ids)]):[{data:[]},{data:[]},{data:[]},{data:[]}];
   return reply({users:users.map(u=>({id:u.id,email:u.email??null,created_at:u.created_at,last_sign_in_at:u.last_sign_in_at??null,email_confirmed_at:u.email_confirmed_at??null,suspended:!!u.app_metadata?.mamu_suspended||!!(u.banned_until&&Date.parse(u.banned_until)>Date.now()),role:r.data?.find(x=>x.user_id===u.id)?.role??"user",devices:d.data?.filter(x=>x.user_id===u.id)??[],subscriptions:s.data?.filter(x=>x.user_id===u.id)??[],payments:p.data?.filter(x=>x.user_id===u.id)??[]})),page,per_page:size,has_more:!q&&users.length===size});
  }
  if(["user_suspend","user_restore"].includes(b.action)){
   const id=String(b.user_id??"");if(!id||id===actor.id)return reply({error:"invalid_target_user"},400);const u=await getUser(id);
   if(u.app_metadata?.role==="super_admin")return reply({error:"cannot_suspend_super_admin"},409);
   const suspended=b.action==="user_suspend",app_metadata={...(u.app_metadata??{}),mamu_suspended:suspended};
   const {error}=await db.auth.admin.updateUserById(id,{app_metadata,ban_duration:suspended?"876000h":"none"});
   if(error)return reply({error:"user_status_update_failed"},500);
   await audit(b.action,"auth_user",id,{suspended:!suspended},{suspended});return reply({status:b.action,suspended});
  }
  if(["user_delete_preview","user_delete"].includes(b.action)){
   const id=String(b.user_id??"");if(!id||id===actor.id)return reply({error:"cannot_delete_current_admin"},409);const u=await getUser(id);
   const [d,s,p]=await Promise.all([db.from("device_profiles").select("*",{count:"exact",head:true}).eq("user_id",id),db.from("subscriptions").select("*",{count:"exact",head:true}).eq("user_id",id),db.from("payment_records").select("*",{count:"exact",head:true}).eq("user_id",id)]);
   const preview={user_id:id,email:u.email,device_profiles:d.count??0,subscriptions:s.count??0,payments:p.count??0};
   if(b.action==="user_delete_preview")return reply({preview,requires_confirmation:true});
   if(b.confirm!==true)return reply({error:"explicit_confirmation_required"},400);
   const {data:role}=await db.from("admin_roles").select("role").eq("user_id",id).maybeSingle();
   if(role?.role==="super_admin"){const {count}=await db.from("admin_roles").select("*",{count:"exact",head:true}).eq("role","super_admin");if((count??0)<=1)return reply({error:"cannot_delete_last_super_admin"},409)}
   await db.from("payment_records").delete().eq("user_id",id);await db.from("subscriptions").delete().eq("user_id",id);await db.from("device_profiles").delete().eq("user_id",id);await db.from("admin_roles").delete().eq("user_id",id);
   const {error}=await db.auth.admin.deleteUser(id,false);if(error)return reply({error:"auth_user_delete_failed",detail:error.message},409);
   await audit("user_delete","auth_user",id,preview,{deleted:true});return reply({status:"user_deleted"});
  }
  if(b.action==="subscriptions_list"){
   let q=db.from("subscriptions").select("*").order("ends_at",{ascending:true,nullsFirst:false}).limit(1000);const f=String(b.filter??"all"),now=new Date().toISOString();
   if(f==="expired")q=q.lt("ends_at",now).neq("status","cancelled");if(f==="expiring")q=q.gt("ends_at",now).lt("ends_at",new Date(Date.now()+7*86400000).toISOString()).eq("status","active");if(f==="active")q=q.eq("status","active");
   const {data,error}=await q;if(error)return reply({error:"subscription_list_failed"},500);
   const ids=[...new Set((data??[]).map(x=>x.user_id))],emails=new Map<string,string|null>();
   for(let p=1;p<=100;p++){const {data:page}=await db.auth.admin.listUsers({page:p,perPage:1000});for(const u of page?.users??[])if(ids.includes(u.id))emails.set(u.id,u.email??null);if((page?.users?.length??0)<1000)break}
   return reply({subscriptions:(data??[]).map(x=>({...x,email:emails.get(x.user_id)??null}))});
  }
  if(["subscription_grant","subscription_update","subscription_cancel","subscription_delete"].includes(b.action)){
   const id=String(b.subscription_id??"");
   if(b.action==="subscription_grant"){const uid=String(b.user_id??""),plan=String(b.plan_code??"");if(!uid||!(plan in plans))return reply({error:"invalid_plan_or_user"},400);await getUser(uid);const start=b.starts_at?date(b.starts_at):new Date().toISOString(),end=plan==="pro_lifetime"?null:b.ends_at?date(b.ends_at):new Date(Date.parse(start)+(plan==="pro_monthly"?30:365)*86400000).toISOString();const {data,error}=await db.from("subscriptions").insert({user_id:uid,plan_code:plan,amount_tzs:Number(b.amount_tzs??0),status:"active",starts_at:start,ends_at:end}).select("*").single();if(error)return reply({error:"subscription_grant_failed",detail:error.message},500);await audit(b.action,"subscription",data.id,null,data);return reply({subscription:data})}
   if(!id)return reply({error:"subscription_id_required"},400);const {data:before}=await db.from("subscriptions").select("*").eq("id",id).maybeSingle();if(!before)return reply({error:"subscription_not_found"},404);
   if(b.action==="subscription_delete"){if(b.confirm!==true)return reply({error:"explicit_confirmation_required"},400);const {error}=await db.from("subscriptions").delete().eq("id",id);if(error)return reply({error:"subscription_delete_failed"},500);await audit(b.action,"subscription",id,before,null);return reply({status:"subscription_deleted"})}
   const patch:Record<string,unknown>={};if(b.action==="subscription_cancel")patch.status="cancelled";else{if(b.plan_code!==undefined){if(!(b.plan_code in plans))return reply({error:"invalid_plan"},400);patch.plan_code=b.plan_code;patch.amount_tzs=Number(b.amount_tzs??plans[b.plan_code])}if(b.status!==undefined){if(!["active","pending","cancelled","expired"].includes(b.status))return reply({error:"invalid_status"},400);patch.status=b.status}if(b.starts_at!==undefined)patch.starts_at=b.starts_at?date(b.starts_at):null;if(b.ends_at!==undefined)patch.ends_at=b.ends_at?date(b.ends_at):null}
   const {data,error}=await db.from("subscriptions").update(patch).eq("id",id).select("*").single();if(error)return reply({error:"subscription_update_failed"},500);await audit(b.action,"subscription",id,before,data);return reply({subscription:data});
  }
  if(b.action==="trial_overview"){const [{data:c},{data:d,error}]=await Promise.all([db.from("app_settings").select("value").eq("key","trial_days").maybeSingle(),db.from("device_profiles").select("user_id,platform,trial_started_at,trial_ends_at,trial_consumed_at,last_seen_at").order("trial_started_at",{ascending:false}).limit(1000)]);if(error)return reply({error:"trial_list_failed"},500);const now=Date.now();return reply({default_days:Number(c?.value??7),trials:(d??[]).map(x=>({...x,state:!x.trial_started_at?"not_started":!x.trial_ends_at||Date.parse(x.trial_ends_at)<=now?"expired":"active"}))})}
  if(["trial_set_default","trial_extend_user","trial_set_global"].includes(b.action)){
   const days=Number(b.days);if(!Number.isInteger(days)||days<1||days>365)return reply({error:"days_must_be_1_to_365"},400);
   if(b.action==="trial_set_default"){const {data:before}=await db.from("app_settings").select("value").eq("key","trial_days").maybeSingle();const {error}=await db.from("app_settings").upsert({key:"trial_days",value:days},{onConflict:"key"});if(error)return reply({error:"trial_setting_failed"},500);await audit(b.action,"app_setting","trial_days",before?.value??null,days);return reply({default_days:days})}
   if(b.action==="trial_extend_user"){const uid=String(b.user_id??"");const {data:before}=await db.from("device_profiles").select("*").eq("user_id",uid).maybeSingle();if(!before)return reply({error:"trial_profile_not_found"},404);const end=new Date((before.trial_ends_at?Date.parse(before.trial_ends_at):Date.now())+days*86400000).toISOString();const {data,error}=await db.from("device_profiles").update({trial_ends_at:end}).eq("user_id",uid).select("*").single();if(error)return reply({error:"trial_update_failed"},500);await audit(b.action,"device_profile",uid,before,data,{added_days:days});return reply({trial_ends_at:end})}
   const {data:rows,error}=await db.from("device_profiles").select("user_id,trial_started_at");if(error)return reply({error:"trial_global_read_failed"},500);let updated=0;for(const row of rows??[]){if(!row.trial_started_at)continue;const end=new Date(Date.parse(row.trial_started_at)+days*86400000).toISOString();const {error:e}=await db.from("device_profiles").update({trial_ends_at:end}).eq("user_id",row.user_id);if(!e)updated++}await audit(b.action,"trial_population",null,null,{updated,days});return reply({updated,days});
  }
  if(b.action==="audit_list"){const {data,error}=await db.from("super_admin_audit_logs").select("*").order("created_at",{ascending:false}).limit(Math.max(10,Math.min(200,Number(b.limit)||100)));if(error)return reply({error:"audit_list_failed"},500);return reply({audit_logs:data??[]})}
  if(b.action==="system_health"){const names=["device_profiles","subscriptions","payment_records","wallpapers","wallpaper_import_queue","super_admin_audit_logs"],counts:Record<string,number|null>={};for(const n of names){const {count,error}=await db.from(n).select("*",{count:"exact",head:true});counts[n]=error?null:count??0}const {data:buckets,error}=await db.storage.listBuckets();return reply({checked_at:new Date().toISOString(),database:"reachable",counts,storage_buckets:error?null:(buckets??[]).map(x=>x.name)})}
  return reply({error:"unknown_action"},400);
 }catch(e){console.error("super-admin-management",e);return reply({error:"management_action_failed",detail:e instanceof Error?e.message:"internal_error"},500)}
});