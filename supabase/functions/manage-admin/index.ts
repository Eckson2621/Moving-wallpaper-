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
 if(userError||!user||user.is_anonymous)return reply({error:"permanent_admin_identity_required"},401);
 const admin=createClient(url,service,{auth:{persistSession:false}});
 const {data:callerRole}=await admin.from("admin_roles").select("role").eq("user_id",user.id).maybeSingle();
 if(callerRole?.role!=="super_admin")return reply({error:"forbidden"},403);
 let body:{action?:string;email?:string;role?:string};
 try{body=await req.json()}catch{return reply({error:"invalid_json"},400)}
 if(body.action==="list"){
  const [roles,users]=await Promise.all([
   admin.from("admin_roles").select("user_id,role,created_at").order("created_at",{ascending:true}),
   admin.auth.admin.listUsers({page:1,perPage:1000})
  ]);
  if(roles.error||users.error)return reply({error:"admin_list_failed"},500);
  const mapped=(roles.data??[]).map(r=>({user_id:r.user_id,role:r.role,created_at:r.created_at,email:users.data.users.find(u=>u.id===r.user_id)?.email??null}));
  return reply({admins:mapped});
 }
 const email=String(body.email??"").trim().toLowerCase();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return reply({error:"invalid_email"},400);
 if(!["grant","revoke"].includes(body.action??""))return reply({error:"invalid_action"},400);
 if(body.action==="grant"&&!["super_admin","content_admin","finance_admin"].includes(body.role??""))return reply({error:"invalid_role"},400);
 const listed=await admin.auth.admin.listUsers({page:1,perPage:1000});
 if(listed.error)return reply({error:"user_lookup_failed"},500);
 let target=listed.data.users.find(u=>u.email?.toLowerCase()===email);
 if(!target&&body.action==="grant"){
  const created=await admin.auth.admin.inviteUserByEmail(email);
  if(created.error)return reply({error:"user_create_failed"},409);
  target=created.data.user;
 }
 if(!target)return reply({error:"user_not_found"},404);
 if(body.action==="grant"){
  const {data:before}=await admin.from("admin_roles").select("*").eq("user_id",target.id).maybeSingle();
  const {data:after,error}=await admin.from("admin_roles").upsert({user_id:target.id,role:body.role},{onConflict:"user_id"}).select("*").single();
  if(error)return reply({error:"role_grant_failed"},500);
  const {error:auditError}=await admin.from("super_admin_audit_logs").insert({actor_user_id:user.id,actor_email:user.email??null,action:"admin_role_grant",target_type:"admin_role",target_id:target.id,before_data:before,after_data:after,metadata:{target_email:email}});
  if(auditError)console.error("admin role audit failed",auditError.message);
  return reply({status:"role_granted",email,role:body.role});
 }
 if(target.id===user.id)return reply({error:"cannot_revoke_self"},409);
 const {data:targetRole}=await admin.from("admin_roles").select("*").eq("user_id",target.id).maybeSingle();
 if(targetRole?.role==="super_admin"){
  const {count}=await admin.from("admin_roles").select("user_id",{count:"exact",head:true}).eq("role","super_admin");
  if((count??0)<=1)return reply({error:"cannot_remove_last_super_admin"},409);
 }
 const {error}=await admin.from("admin_roles").delete().eq("user_id",target.id);
 if(error)return reply({error:"role_revoke_failed"},500);
 const {error:auditError}=await admin.from("super_admin_audit_logs").insert({actor_user_id:user.id,actor_email:user.email??null,action:"admin_role_revoke",target_type:"admin_role",target_id:target.id,before_data:targetRole,after_data:null,metadata:{target_email:email}});
 if(auditError)console.error("admin role audit failed",auditError.message);
 return reply({status:"role_revoked",email});
});
