import {useState} from "react";
import {supabase} from "../lib/supabase";

type Plan="pro_monthly"|"pro_yearly"|"pro_lifetime";
const plans:{code:Plan;name:string;tzs:string;usd:string;term:string;features:string[]}[]=[
 {code:"pro_monthly",name:"Pro Monthly",tzs:"TSh 3,500",usd:"$2.99",term:"Kwa siku 30",features:["Wallpapers zote bila kikomo","AI generation bila kikomo","Hakuna matangazo kabisa","Ubora hadi 4K","Wallpaper mpya kila wiki"]},
 {code:"pro_yearly",name:"Pro Yearly",tzs:"TSh 25,000",usd:"$19.99",term:"Kwa siku 365",features:["Kila kitu cha Pro","Wallpapers 4K bila kikomo","AI generation bila kikomo","Hakuna matangazo","Wallpaper mpya kila wiki"]},
 {code:"pro_lifetime",name:"Pro Lifetime",tzs:"TSh 65,000",usd:"$39.99",term:"Malipo mara moja",features:["Kila kitu cha Pro","Hakuna ada za kurudia","Matumizi ya maisha yote","Wallpapers 4K na AI bila kikomo","Wallpaper mpya kila wiki"]}
];
export default function SubscriptionPlans(){
 const [selected,setSelected]=useState<Plan|null>(null);
 const [phone,setPhone]=useState("");
 const [reference,setReference]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const beginTrial=async()=>{
  if(!supabase){setMessage("Huduma ya akaunti haipatikani kwa sasa.");return}
  setBusy(true);let token=window.localStorage.getItem("mamu.device.token.v1");
  if(!token){token=window.crypto.randomUUID();window.localStorage.setItem("mamu.device.token.v1",token)}
  const {data,error}=await supabase.functions.invoke("start-trial",{body:{platform:"web",device_token:token,app_version:"0.2.0"}});
  if(error||!data?.trial_ends_at){setMessage(data?.status==="trial_already_used_on_device"?"Jaribio la siku 7 limeshatumika kwenye kifaa hiki.":error?.message??"Jaribio la Pro halikuweza kuanzishwa.");setBusy(false);return}
  setMessage("Pro imewashwa bure kwa siku 7. Furahia MAMU!");
  setBusy(false);
  window.setTimeout(()=>window.location.reload(),1200);
 };
 const pay=async()=>{
  if(!supabase||!selected)return;
  if(!/^\\+?[0-9]{9,15}$/.test(phone.trim())){setMessage("Weka namba ya simu uliyotumia Airtel Money.");return}
  if(reference.trim().length<4){setMessage("Weka Airtel transaction ID / kumbukumbu ya muamala.");return}
  setBusy(true);
  const {data,error}=await supabase.functions.invoke("submit-payment",{body:{plan_code:selected,payer_phone:phone.trim(),provider_reference:reference.trim()}});
  setMessage(error?error.message:(data?.status==="pending"?"Ombi limepokelewa. Pro itawashwa baada ya Super Admin kuthibitisha muamala wa Airtel.":"Ombi limetumwa."));
  if(!error){setPhone("");setReference("")}
  setBusy(false);
 };
 return <section id="plans" className="section plans"><div className="heading center"><div><span className="eyebrow">MAMU SUBSCRIPTIONS</span><h2>Chagua <em>mpango wako.</em></h2><p>Free, Pro au Pro Lifetime. Bei za USD ni thamani elekezi; malipo ya Tanzania ni TSh kupitia Airtel Lipa.</p></div></div>
  <div className="plansGrid">
   <article><span className="eyebrow">FREE · TSh 0</span><h3>Bure <small>/ mwezi 0 · mwaka 0</small></h3><p>Anza kutumia MAMU bila kulipa.</p><ul><li>✓ Wallpapers 30 za kawaida</li><li>✓ AI generation mara 3 kwa siku</li><li>✓ Matangazo yanaonekana</li></ul><button onClick={()=>setSelected(null)}>Tumia Free</button></article>
   <article className="featured"><span className="eyebrow">PRO · SIKU 7 BURE</span><h3>TSh 3,500 <small>/ mwezi · $2.99</small></h3><p>Uzoefu kamili wa MAMU.</p><ul>{plans[0].features.map(x=><li key={x}>✓ {x}</li>)}</ul><button disabled={busy} onClick={beginTrial}>{busy?"Inatayarisha...":"Anza siku 7 bure"}</button><button className="secondary-plan" onClick={()=>{setSelected("pro_monthly");setMessage("")}}>Lipa Pro Monthly</button></article>
   <article><span className="eyebrow">PRO YEARLY</span><h3>TSh 25,000 <small>/ mwaka · $19.99</small></h3><p>Pro kwa mwaka mzima.</p><ul>{plans[1].features.map(x=><li key={x}>✓ {x}</li>)}</ul><button disabled={busy} onClick={beginTrial}>Anza siku 7 bure</button><button className="secondary-plan" onClick={()=>{setSelected("pro_yearly");setMessage("")}}>Lipa Pro Yearly</button></article>
   <article><span className="eyebrow">PRO LIFETIME</span><h3>TSh 65,000 <small>/ mara moja · $39.99</small></h3><p>Lipa mara moja, tumia maisha yote.</p><ul>{plans[2].features.map(x=><li key={x}>✓ {x}</li>)}</ul><button disabled={busy} onClick={beginTrial}>Anza siku 7 bure</button><button className="secondary-plan" onClick={()=>{setSelected("pro_lifetime");setMessage("")}}>Nunua Lifetime</button></article>
  </div>
  {message?<p className="admin-message">{message}</p>:null}
  {selected?<div className="overlay" onClick={()=>setSelected(null)}><div className="dialog" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setSelected(null)}>×</button><span className="eyebrow">AIRTEL MONEY LIPA</span><h2>{plans.find(p=>p.code===selected)?.name}</h2><p>Lipa kiasi sahihi kwa namba ya Lipa hapa chini. Usitume fedha kwa namba nyingine.</p><div className="airtel-recipient"><small>JINA LA MPOKEAJI</small><strong>ECKSON AMULIKE MWAMPAJA</strong><small>AIRTEL LIPA NAMBA</small><b>653740570</b><h3>{plans.find(p=>p.code===selected)?.tzs} <small>{plans.find(p=>p.code===selected)?.usd}</small></h3></div><label>Namba ya simu uliyotumia kulipia<input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+255..."/></label><label>Airtel transaction ID / kumbukumbu<input value={reference} onChange={e=>setReference(e.target.value)} placeholder="Ingiza transaction ID"/></label><p className="payment-note">Baada ya kutuma ombi, Super Admin atalinganisha transaction ID na malipo yaliyopokelewa kabla ya kuwasha subscription. Hakuna activation ya moja kwa moja kwa kuweka reference pekee.</p><button className="btn" disabled={busy} onClick={pay}>{busy?"Inatuma...":"Nimetuma malipo · Thibitisha"}</button>{message?<p className="admin-message">{message}</p>:null}</div></div>:null}
 </section>;
}
