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
   const page=Math.max(1,Number(b.page)||1),size=Math.max(10,Math.min(100,Number(b.per_page)||25)),q=String(b.query??"").trim().toLowerCase();let users:any[]=[],matchedCount:number|null=null;
   if(q&&/^[0-9a-f-]{36}$/i.test(q)){const {data,error}=await db.auth.admin.getUserById(q);if(error)return reply({error:"lookup_failed"},500);if(data.user)users=[data.user]}
   else if(q){for(let p=1;p<=100;p++){const {data,error}=await db.auth.admin.listUsers({page:p,perPage:1000});if(error)return reply({error:"user_list_failed"},500);const batch=data.users??[];users.push(...batch.filter(u=>(u.email??"").toLowerCase().includes(q)||u.id.toLowerCase().includes(q)));if(batch.length<1000)break}users.sort((a,b)=>(b.created_at??"").localeCompare(a.created_at??""));matchedCount=users.length;users=users.slice((page-1)*size,page*size)}
   else{const {data,error}=await db.auth.admin.listUsers({page,perPage:size});if(error)return reply({error:"user_list_failed"},500);users=data.users??[]}
   const ids=users.map(u=>u.id);
   const [d,s,p,r,g,h]=ids.length?await Promise.all([db.from("device_profiles").select("*").in("user_id",ids),db.from("subscriptions").select("*").in("user_id",ids).order("created_at",{ascending:false}),db.from("payment_records").select("id,user_id,amount_tzs,status,submitted_at,reviewed_at").in("user_id",ids).order("submitted_at",{ascending:false}),db.from("admin_roles").select("user_id,role").in("user_id",ids),db.from("ai_generation_usage").select("user_id,usage_date,generation_count,updated_at").in("user_id",ids).order("usage_date",{ascending:false}),db.from("user_activity_events").select("id,user_id,event_type,wallpaper_id,category_slug,created_at,metadata").in("user_id",ids).order("created_at",{ascending:false}).limit(5000)]):[{data:[]},{data:[]},{data:[]},{data:[]},{data:[]},{data:[]}];
   return reply({users:users.map(u=>({id:u.id,email:u.email??null,created_at:u.created_at,last_sign_in_at:u.last_sign_in_at??null,email_confirmed_at:u.email_confirmed_at??null,suspended:!!u.app_metadata?.mamu_suspended||!!(u.banned_until&&Date.parse(u.banned_until)>Date.now()),role:r.data?.find(x=>x.user_id===u.id)?.role??"user",devices:d.data?.filter(x=>x.user_id===u.id)??[],subscriptions:s.data?.filter(x=>x.user_id===u.id)??[],payments:p.data?.filter(x=>x.user_id===u.id)??[],ai_usage:g.data?.filter(x=>x.user_id===u.id)??[],activity:h.data?.filter(x=>x.user_id===u.id)??[]})),page,per_page:size,has_more:matchedCount!==null?matchedCount>page*size:users.length===size});
  }
  if(["user_suspend","user_restore"].includes(b.action)){
   const id=String(b.user_id??"");if(!id||id===actor.id)return reply({error:"invalid_target_user"},400);const u=await getUser(id);
   const {data:targetRole}=await db.from("admin_roles").select("role").eq("user_id",id).maybeSingle();if(targetRole?.role==="super_admin")return reply({error:"cannot_suspend_super_admin"},409);
   const suspended=b.action==="user_suspend",app_metadata={...(u.app_metadata??{}),mamu_suspended:suspended};
   const {error:restrictionError}=await db.from("account_restrictions").upsert({user_id:id,is_suspended:suspended,reason:suspended?"Suspended by Super Admin":null,updated_by:actor.id,updated_at:new Date().toISOString()},{onConflict:"user_id"});
   if(restrictionError)return reply({error:"account_restriction_update_failed"},500);
   const {error}=await db.auth.admin.updateUserById(id,{app_metadata,ban_duration:suspended?"876000h":"none"});
   if(error){await db.from("account_restrictions").upsert({user_id:id,is_suspended:!suspended,updated_by:actor.id,updated_at:new Date().toISOString()},{onConflict:"user_id"});return reply({error:"user_status_update_failed"},500)}
   let sessionsRevoked=0;if(suspended){const {data:revoked,error:revokeError}=await db.rpc("revoke_user_sessions",{p_user_id:id});if(revokeError){await audit(b.action,"auth_user",id,{suspended:!suspended},{suspended},{session_revoke_error:revokeError.message});return reply({error:"sessions_revoke_failed",detail:revokeError.message},500)}sessionsRevoked=Number(revoked??0)}
   await audit(b.action,"auth_user",id,{suspended:!suspended},{suspended},{sessions_revoked:sessionsRevoked});return reply({status:b.action,suspended,sessions_revoked:sessionsRevoked});
  }
  if(["user_delete_preview","user_delete"].includes(b.action)){
   const id=String(b.user_id??"");if(!id||id===actor.id)return reply({error:"cannot_delete_current_admin"},409);const u=await getUser(id);
   const [d,s,p,g,h]=await Promise.all([db.from("device_profiles").select("*",{count:"exact",head:true}).eq("user_id",id),db.from("subscriptions").select("*",{count:"exact",head:true}).eq("user_id",id),db.from("payment_records").select("*",{count:"exact",head:true}).eq("user_id",id),db.from("ai_generation_usage").select("*",{count:"exact",head:true}).eq("user_id",id),db.from("user_activity_events").select("*",{count:"exact",head:true}).eq("user_id",id)]);
   const {data:storageCount,error:storageError}=await db.rpc("count_user_storage_objects",{p_user_id:id});if(storageError)return reply({error:"storage_preflight_failed"},500);const preview={user_id:id,email:u.email,device_profiles:d.count??0,subscriptions:s.count??0,payments:p.count??0,ai_usage_days:g.count??0,activity_events:h.count??0,storage_objects:Number(storageCount??0)};
   if(b.action==="user_delete_preview")return reply({preview,requires_confirmation:true});
   if(b.confirm!==true)return reply({error:"explicit_confirmation_required"},400);
   if(preview.storage_objects>0)return reply({error:"user_owns_storage_objects_transfer_before_delete",detail:"Account data remains intact. Transfer or remove the user-owned Storage objects first.",storage_objects:preview.storage_objects},409);
   const {data:role}=await db.from("admin_roles").select("role").eq("user_id",id).maybeSingle();
   if(role?.role==="super_admin"){const {count}=await db.from("admin_roles").select("*",{count:"exact",head:true}).eq("role","super_admin");if((count??0)<=1)return reply({error:"cannot_delete_last_super_admin"},409)}
   const {error}=await db.auth.admin.deleteUser(id,false);if(error)return reply({error:"auth_user_delete_failed",detail:error.message+" No account tables were deleted. If this user owns Storage files, transfer or remove those objects first."},409);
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
  if(["subscription_grant","subscription_update","subscription_cancel","subscription_suspend","subscription_resume","subscription_delete"].includes(b.action)){
   const id=String(b.subscription_id??"");
   if(b.action==="subscription_grant"){const uid=String(b.user_id??""),plan=String(b.plan_code??"");if(!uid||!(plan in plans))return reply({error:"invalid_plan_or_user"},400);await getUser(uid);const start=b.starts_at?date(b.starts_at):new Date().toISOString(),end=plan==="pro_lifetime"?null:b.ends_at?date(b.ends_at):new Date(Date.parse(start)+(plan==="pro_monthly"?30:365)*86400000).toISOString();const {data,error}=await db.from("subscriptions").insert({user_id:uid,plan_code:plan,amount_tzs:Number(b.amount_tzs??plans[plan]),status:"active",starts_at:start,ends_at:end}).select("*").single();if(error)return reply({error:"subscription_grant_failed",detail:error.message},500);await audit(b.action,"subscription",data.id,null,data);return reply({subscription:data})}
   if(!id)return reply({error:"subscription_id_required"},400);const {data:before}=await db.from("subscriptions").select("*").eq("id",id).maybeSingle();if(!before)return reply({error:"subscription_not_found"},404);
   if(b.action==="subscription_delete"){if(b.confirm!==true)return reply({error:"explicit_confirmation_required"},400);const {error}=await db.from("subscriptions").delete().eq("id",id);if(error)return reply({error:"subscription_delete_failed"},500);await audit(b.action,"subscription",id,before,null);return reply({status:"subscription_deleted"})}
   const patch:Record<string,unknown>={};if(b.action==="subscription_cancel")patch.status="cancelled";else if(b.action==="subscription_suspend")patch.status="paused";else if(b.action==="subscription_resume")patch.status="active";else{if(b.plan_code!==undefined){if(!(b.plan_code in plans))return reply({error:"invalid_plan"},400);patch.plan_code=b.plan_code;patch.amount_tzs=Number(b.amount_tzs??plans[b.plan_code])}if(b.status!==undefined){if(!["active","pending","paused","cancelled","expired","rejected"].includes(b.status))return reply({error:"invalid_status"},400);patch.status=b.status}if(b.starts_at!==undefined)patch.starts_at=b.starts_at?date(b.starts_at):null;if(b.ends_at!==undefined)patch.ends_at=b.ends_at?date(b.ends_at):null}
   const {data,error}=await db.from("subscriptions").update(patch).eq("id",id).select("*").single();if(error)return reply({error:"subscription_update_failed"},500);await audit(b.action,"subscription",id,before,data);return reply({subscription:data});
  }
  if(b.action==="trial_overview"){const [{data:c},{data:d,error}]=await Promise.all([db.from("app_settings").select("value").eq("key","trial_days").maybeSingle(),db.from("device_profiles").select("user_id,platform,trial_started_at,trial_ends_at,trial_consumed_at,last_seen_at").order("trial_started_at",{ascending:false}).limit(1000)]);if(error)return reply({error:"trial_list_failed"},500);const now=Date.now();return reply({default_days:Number(c?.value??7),trials:(d??[]).map(x=>({...x,state:!x.trial_started_at?"not_started":!x.trial_ends_at||Date.parse(x.trial_ends_at)<=now?"expired":"active"}))})}
  if(["trial_set_default","trial_extend_user","trial_set_global"].includes(b.action)){
   const days=Number(b.days);if(!Number.isInteger(days)||days<1||days>365)return reply({error:"days_must_be_1_to_365"},400);
   if(b.action==="trial_set_default"){const {data:before}=await db.from("app_settings").select("value").eq("key","trial_days").maybeSingle();const {error}=await db.from("app_settings").upsert({key:"trial_days",value:days},{onConflict:"key"});if(error)return reply({error:"trial_setting_failed"},500);await audit(b.action,"app_setting","trial_days",before?.value??null,days);return reply({default_days:days})}
   if(b.action==="trial_extend_user"){const uid=String(b.user_id??"");const {data:before}=await db.from("device_profiles").select("*").eq("user_id",uid).maybeSingle();if(!before)return reply({error:"trial_profile_not_found"},404);const end=new Date(Math.max(Date.now(),before.trial_ends_at?Date.parse(before.trial_ends_at):Date.now())+days*86400000).toISOString();const {data,error}=await db.from("device_profiles").update({trial_ends_at:end}).eq("user_id",uid).select("*").single();if(error)return reply({error:"trial_update_failed"},500);await audit(b.action,"device_profile",uid,before,data,{added_days:days});return reply({trial_ends_at:end})}
   const {data:updated,error}=await db.rpc("set_mamu_trial_days",{p_days:days});if(error)return reply({error:"trial_global_update_failed",detail:error.message},500);await audit(b.action,"trial_population",null,null,{updated,days});return reply({updated:Number(updated??0),days});
  }
  if(b.action==="category_create"){
   const name=String(b.name??"").trim(),slug=String(b.slug??"").trim().toLowerCase().replace(/[^a-z0-9-]/g,"-");if(!name||!slug)return reply({error:"category_name_and_slug_required"},400);
   const {data,error}=await db.from("wallpaper_categories").insert({name,slug,description:String(b.description??""),sort_order:Number(b.sort_order??100),is_active:true,group_key:String(b.group_key??"standard"),icon_key:String(b.icon_key??"image"),region_scope:String(b.region_scope??"africa")}).select("*").single();
   if(error)return reply({error:"category_create_failed",detail:error.message},409);await audit("category_create","wallpaper_category",data.id,null,data);return reply({category:data});
  }
  if(b.action==="categories_list"||b.action==="categories_update"){
   if(b.action==="categories_list"){const {data,error}=await db.from("wallpaper_categories").select("*").order("sort_order");if(error)return reply({error:"category_list_failed"},500);return reply({categories:data??[]})}
   const id=String(b.id??""),patch:Record<string,unknown>={};for(const k of ["name","description","sort_order","is_active","group_key","icon_key","region_scope"])if(b[k]!==undefined)patch[k]=b[k];
   const {data:before}=await db.from("wallpaper_categories").select("*").eq("id",id).maybeSingle();const {data,error}=await db.from("wallpaper_categories").update(patch).eq("id",id).select("*").single();if(error)return reply({error:"category_update_failed"},500);await audit("category_update","wallpaper_category",id,before,data);return reply({category:data});
  }
  if(b.action==="wallpapers_list"){const {data,error}=await db.from("wallpapers").select("*,wallpaper_motion_variants(*),wallpaper_sources(*)").order("created_at",{ascending:false}).limit(500);if(error)return reply({error:"wallpaper_list_failed"},500);return reply({wallpapers:data??[]})}
  if(b.action==="wallpaper_update"){
   const id=String(b.id??""),{data:before}=await db.from("wallpapers").select("*").eq("id",id).maybeSingle();if(!before)return reply({error:"wallpaper_not_found"},404);
   const patch:Record<string,unknown>={};for(const k of ["title","description","loop_duration_seconds","source_url","license_name","license_url","creator_credit","editorial_note","is_premium","is_published"])if(b[k]!==undefined)patch[k]=b[k];
   if(b.is_archived!==undefined){patch.is_archived=!!b.is_archived;patch.archived_at=b.is_archived?new Date().toISOString():null;if(b.is_archived)patch.is_published=false}
   const {data,error}=await db.from("wallpapers").update(patch).eq("id",id).select("*").single();if(error)return reply({error:"wallpaper_update_failed"},500);await audit("wallpaper_update","wallpaper",id,before,data);return reply({wallpaper:data});
  }
  if(b.action==="variant_update"||b.action==="variant_delete"){
   const id=String(b.id??""),{data:before}=await db.from("wallpaper_motion_variants").select("*").eq("id",id).maybeSingle();if(!before)return reply({error:"variant_not_found"},404);
   if(b.action==="variant_delete"){if(b.confirm!==true)return reply({error:"explicit_confirmation_required"},400);const {error}=await db.from("wallpaper_motion_variants").delete().eq("id",id);if(error)return reply({error:"variant_delete_failed"},500);await audit("variant_delete","wallpaper_motion_variant",id,before,null);return reply({status:"variant_deleted"})}
   const patch:Record<string,unknown>={};for(const k of ["duration_seconds","trim_start_seconds","trim_end_seconds","priority","is_active","time_windows","weather_conditions","region_codes"])if(b[k]!==undefined)patch[k]=b[k];
   const {data,error}=await db.from("wallpaper_motion_variants").update(patch).eq("id",id).select("*").single();if(error)return reply({error:"variant_update_failed"},500);await audit("variant_update","wallpaper_motion_variant",id,before,data);return reply({variant:data});
  }
  if(b.action==="source_update"){
   const wallpaperId=String(b.wallpaper_id??""),id=String(b.id??"");const patch={wallpaper_id:wallpaperId,source_url:String(b.source_url??""),source_name:String(b.source_name??""),creator:String(b.creator??""),credit:String(b.credit??""),license_name:String(b.license_name??""),license_url:String(b.license_url??""),verification_note:String(b.verification_note??""),verified_at:b.verified?new Date().toISOString():null,updated_at:new Date().toISOString()};
   if(!wallpaperId||!patch.source_url||!patch.license_name||!patch.license_url)return reply({error:"source_and_license_required"},400);
   const result=id?await db.from("wallpaper_sources").update(patch).eq("id",id).select("*").single():await db.from("wallpaper_sources").insert(patch).select("*").single();
   if(result.error)return reply({error:"source_update_failed",detail:result.error.message},500);const {error:wallpaperError}=await db.from("wallpapers").update({source_url:patch.source_url,license_name:patch.license_name,license_url:patch.license_url,creator_credit:patch.credit}).eq("id",wallpaperId);if(wallpaperError)return reply({error:"source_saved_wallpaper_metadata_sync_failed"},500);await audit("source_update","wallpaper_source",result.data.id,null,result.data);return reply({source:result.data});
  }
  if(b.action==="roles_list"){
   const {data,error}=await db.from("admin_roles").select("user_id,role,created_at").order("created_at");if(error)return reply({error:"roles_list_failed"},500);
   const admins=[];for(const row of data??[]){const {data:u}=await db.auth.admin.getUserById(row.user_id);admins.push({...row,email:u.user?.email??null})}return reply({admins});
  }
  if(b.action==="role_update"){
   const id=String(b.user_id??""),role=String(b.role??"");if(!id||!["super_admin","content_admin","finance_admin"].includes(role))return reply({error:"invalid_role"},400);
   if(id===actor.id&&role!=="super_admin")return reply({error:"cannot_demote_self"},409);await getUser(id);
   const {data:before}=await db.from("admin_roles").select("*").eq("user_id",id).maybeSingle();
   if(before?.role==="super_admin"&&role!=="super_admin"){const {count}=await db.from("admin_roles").select("*",{count:"exact",head:true}).eq("role","super_admin");if((count??0)<=1)return reply({error:"cannot_remove_last_super_admin"},409)}
   const {data,error}=await db.from("admin_roles").upsert({user_id:id,role},{onConflict:"user_id"}).select("*").single();if(error)return reply({error:"role_update_failed",detail:error.message},500);await audit("role_update","admin_role",id,before,data);return reply({role:data});
  }
  if(b.action==="role_revoke"){
   const id=String(b.user_id??"");if(!id||id===actor.id)return reply({error:"cannot_revoke_self"},409);
   const {data:before}=await db.from("admin_roles").select("*").eq("user_id",id).maybeSingle();if(before?.role==="super_admin"){const {count}=await db.from("admin_roles").select("*",{count:"exact",head:true}).eq("role","super_admin");if((count??0)<=1)return reply({error:"cannot_remove_last_super_admin"},409)}
   const {error}=await db.from("admin_roles").delete().eq("user_id",id);if(error)return reply({error:"role_revoke_failed"},500);await audit("role_revoke","admin_role",id,before,null);return reply({status:"role_revoked"});
  }
  if(b.action==="audit_list"){const {data,error}=await db.from("super_admin_audit_logs").select("*").order("created_at",{ascending:false}).limit(Math.max(10,Math.min(200,Number(b.limit)||100)));if(error)return reply({error:"audit_list_failed"},500);return reply({audit_logs:data??[]})}
  if(b.action==="system_health"){const names=["device_profiles","subscriptions","payment_records","wallpapers","wallpaper_import_queue","super_admin_audit_logs","account_restrictions","user_activity_events"],counts:Record<string,number|null>={};for(const n of names){const {count,error}=await db.from(n).select("*",{count:"exact",head:true});counts[n]=error?null:count??0}const {data:buckets,error}=await db.storage.listBuckets();return reply({checked_at:new Date().toISOString(),database:"reachable",counts,storage_buckets:error?null:(buckets??[]).map(x=>x.name),backup_status:"not_configured"})}
  return reply({error:"unknown_action"},400);
 }catch(e){console.error("super-admin-management",e);return reply({error:"management_action_failed",detail:e instanceof Error?e.message:"internal_error"},500)}
});