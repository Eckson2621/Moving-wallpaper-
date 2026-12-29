import {useEffect,useState} from "react";
import {supabase} from "../lib/supabase";

type PlanCode="monthly"|"yearly";
type PaymentInfo={enabled:boolean;provider:string;recipient_name:string;recipient_number:string;instructions:string};

export default function SubscriptionPlans(){
 const [plan,setPlan]=useState<PlanCode>("monthly");
 const [payment,setPayment]=useState<PaymentInfo>({enabled:false,provider:"Mobile Money",recipient_name:"",recipient_number:"",instructions:"Malipo ya MAMU bado hayajawashwa."});
 const [phone,setPhone]=useState("");
 const [reference,setReference]=useState("");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 useEffect(()=>{let active=true;(async()=>{if(!supabase)return;const {data}=await supabase.from("app_settings").select("value").eq("key","payment_instructions").maybeSingle();if(active&&data?.value)setPayment(data.value as PaymentInfo)})();return()=>{active=false}},[]);
 const submit=async()=>{
  if(!supabase)return;
  if(!/^\\+?[0-9]{9,15}$/.test(phone.trim())){setMessage("Weka namba sahihi ya simu uliyotumia kulipia.");return}
  if(reference.trim().length<5){setMessage("Weka transaction ID ya muamala.");return}
  setBusy(true);
  const {data,error}=await supabase.functions.invoke("submit-payment",{body:{plan_code:plan,payer_phone:phone.trim(),provider_reference:reference.trim()}});
  setMessage(error?error.message:(data?.status==="pending_review"?"Ombi limepokelewa. Subscription itawashwa baada ya Finance Admin kuthibitisha muamala.":"Ombi limetumwa."));
  if(!error){setPhone("");setReference("")}
  setBusy(false);
 };
 return <section id="plans" className="section plans">
  <div className="heading center"><div><span className="eyebrow">MAMU MEMBERSHIP</span><h2>Chagua <em>mpango wako.</em></h2><p>Jaribio la siku 7 kwa mtumiaji mpya. Hakuna auto-renewal; subscription huanza baada ya malipo kuthibitishwa.</p></div></div>
  <div className="plansGrid">
   <button type="button" className={plan==="monthly"?"plan-card featured":"plan-card"} onClick={()=>setPlan("monthly")}><span className="eyebrow">MONTHLY</span><strong>TSh 5,000</strong><small>Siku 30</small><span>Chagua mpango wa mwezi</span></button>
   <button type="button" className={plan==="yearly"?"plan-card featured":"plan-card"} onClick={()=>setPlan("yearly")}><span className="eyebrow">YEARLY · Okoa zaidi</span><strong>TSh 50,000</strong><small>Siku 365</small><span>Chagua mpango wa mwaka</span></button>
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
