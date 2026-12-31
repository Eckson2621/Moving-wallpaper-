import {useEffect,useState} from "react";
import {supabase} from "../lib/supabase";

type PlanCode="pro_monthly"|"pro_yearly"|"pro_lifetime";
type PaymentInfo={enabled:boolean;provider:string;recipient_name:string;recipient_number:string;instructions:string};

const plans:{code:PlanCode;eyebrow:string;price:string;usd:string;duration:string;description:string}[]=[
 {code:"pro_monthly",eyebrow:"PRO MONTHLY",price:"TSh 3,500",usd:"$2.99",duration:"Siku 30",description:"Mpango wa mwezi"},
 {code:"pro_yearly",eyebrow:"PRO YEARLY · Okoa zaidi",price:"TSh 25,000",usd:"$19.99",duration:"Siku 365",description:"Mpango wa mwaka"},
 {code:"pro_lifetime",eyebrow:"PRO LIFETIME",price:"TSh 65,000",usd:"$39.99",duration:"Mara moja · Bila kuisha",description:"Lipa mara moja, tumia bila kikomo"},
];

export default function SubscriptionPlans(){
 const [plan,setPlan]=useState<PlanCode>("pro_monthly");
 const [payment,setPayment]=useState<PaymentInfo>({enabled:false,provider:"Mobile Money",recipient_name:"",recipient_number:"",instructions:"Malipo ya MAMU bado hayajawashwa."});
 const [phone,setPhone]=useState("");
 const [reference,setReference]=useState("");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 useEffect(()=>{let active=true;(async()=>{if(!supabase)return;const {data}=await supabase.from("app_settings").select("value").eq("key","payment_instructions").maybeSingle();if(active&&data?.value)setPayment(data.value as PaymentInfo)})();return()=>{active=false}},[]);
 const submit=async()=>{
  if(!supabase)return;
  if(!/^\+?[0-9]{9,15}$/.test(phone.trim())){setMessage("Weka namba sahihi ya simu uliyotumia kulipia.");return}
  if(reference.trim().length<4){setMessage("Weka transaction ID ya muamala.");return}
  setBusy(true);
  const {data,error}=await supabase.functions.invoke("submit-payment",{body:{plan_code:plan,payer_phone:phone.trim(),provider_reference:reference.trim()}});
  setMessage(error?error.message:(data?.status==="pending"?"Ombi limepokelewa. Subscription itawashwa baada ya Super Admin kuthibitisha muamala.":"Ombi limetumwa."));
  if(!error){setPhone("");setReference("")}
  setBusy(false);
 };
 return <section id="plans" className="section plans">
  <div className="heading center"><div><span className="eyebrow">MAMU MEMBERSHIP</span><h2>Chagua <em>mpango wako.</em></h2><p>Jaribio la siku 14 kwa mtumiaji mpya. Hakuna auto-renewal; muda wa Pro huanza baada ya Super Admin kuthibitisha malipo.</p></div></div>
  <div className="plansGrid">
   <div className="plan-card free-plan-card"><span className="eyebrow">FREE · BURE</span><strong>TSh 0</strong><small>Kila mwezi / mwaka</small><span>Hadi wallpapers 30 za kawaida · AI mara 3 kwa siku · matangazo.</span></div>
   {plans.map(item=><button key={item.code} type="button" className={plan===item.code?"plan-card featured":"plan-card"} onClick={()=>setPlan(item.code)}><span className="eyebrow">{item.eyebrow}</span><strong>{item.price}</strong><small>{item.usd} · {item.duration}</small><span>{item.description}</span></button>)}
  </div>
  {payment.enabled&&payment.recipient_number?<div className="payment-form subscription-payment">
   <span className="eyebrow">MALIPO YA MAMU · {payment.provider}</span>
   <p>Lipa kwa taarifa rasmi za MAMU hapa chini. Usitume fedha kwa namba nyingine.</p>
   <b>{payment.recipient_name}</b><h3>{payment.recipient_number}</h3><p>{payment.instructions}</p>
   <label>Namba uliyotumia kulipia<input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+2557..."/></label>
   <label>Transaction ID / kumbukumbu ya muamala<input value={reference} onChange={e=>setReference(e.target.value)} placeholder="Ingiza transaction ID"/></label>
   <button className="btn" disabled={busy} onClick={submit}>{busy?"Inatuma...":"Tuma uthibitisho wa malipo"}</button>
  </div>:<p className="warning">Malipo bado hayajawashwa. Super Admin ataweka na kuthibitisha mpokeaji rasmi wa MAMU kabla ya kupokea fedha.</p>}
  {message?<p className="admin-message">{message}</p>:null}
  <p className="plan-footnote">Bei zote ni TSh. <a href="/terms.html">Masharti ya matumizi</a> · <a href="/privacy.html">Sera ya faragha</a>.</p>
 </section>;
}
