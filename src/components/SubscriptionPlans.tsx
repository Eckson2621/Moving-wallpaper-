import {useEffect,useState} from "react";
import {supabase} from "../lib/supabase";

type PlanCode="pro_monthly"|"pro_yearly"|"pro_lifetime";
type SubscriptionRecord={id:string;plan_code:string;status:string;starts_at:string|null;ends_at:string|null;created_at:string};
type PaymentInfo={enabled:boolean;provider:string;recipient_name:string;recipient_number:string;instructions:string};

const plans:{code:PlanCode;eyebrow:string;price:string;usd:string;duration:string;description:string}[]=[
 {code:"pro_monthly",eyebrow:"PRO MONTHLY",price:"TSh 3,500",usd:"$2.99",duration:"Siku 30",description:"Mpango wa mwezi"},
 {code:"pro_yearly",eyebrow:"PRO YEARLY · Okoa zaidi",price:"TSh 25,000",usd:"$19.99",duration:"Siku 365",description:"Mpango wa mwaka"},
 {code:"pro_lifetime",eyebrow:"PRO LIFETIME",price:"TSh 65,000",usd:"$39.99",duration:"Mara moja · Bila kuisha",description:"Lipa mara moja, tumia bila kikomo"},
];

export default function SubscriptionPlans({isFreeSelected,onChooseFree}:{isFreeSelected:boolean;onChooseFree:()=>void}){
 const [plan,setPlan]=useState<PlanCode>("pro_monthly");
 const [payment,setPayment]=useState<PaymentInfo>({enabled:false,provider:"Mobile Money",recipient_name:"",recipient_number:"",instructions:"Malipo ya MAMU bado hayajawashwa."});
 const [phone,setPhone]=useState("");
 const [reference,setReference]=useState("");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [history,setHistory]=useState<SubscriptionRecord[]>([]);
 const [historyLoading,setHistoryLoading]=useState(true);
 const [historyMessage,setHistoryMessage]=useState("");
 useEffect(()=>{let active=true;(async()=>{if(!supabase){setHistoryLoading(false);return}const [{data:settings},{data:{session}}]=await Promise.all([supabase.from("app_settings").select("value").eq("key","payment_instructions").maybeSingle(),supabase.auth.getSession()]);let plansData:any[]|null=null;let historyError:any=null;if(session?.user){const result=await supabase.from("subscriptions").select("id,user_id,plan_code,status,starts_at,ends_at,created_at").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(30);plansData=result.data;historyError=result.error;}if(!active)return;if(settings?.value)setPayment(settings.value as PaymentInfo);if(historyError)setHistoryMessage("Historia ya subscriptions haikuweza kupakiwa.");else if(session?.user){const mine=(plansData??[]).filter((item:any)=>item.user_id===session.user.id);setHistory(mine as SubscriptionRecord[])}else setHistoryMessage("Inasubiri utambulisho wa kifaa.");setHistoryLoading(false)})();return()=>{active=false}},[]);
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
   <button type="button" className={isFreeSelected?"plan-card free-plan-card featured":"plan-card free-plan-card"} onClick={onChooseFree}><span className="eyebrow">FREE · BURE {isFreeSelected?"· UNATUMIA SASA":""}</span><strong>TSh 0</strong><small>Bila malipo · Hakuna muda wa kuisha</small><span>Hadi wallpapers 30 za kawaida · AI mara 3 kwa siku · matangazo.</span><b>{isFreeSelected?"Mpango unaotumika":"Chagua kutumia Free"}</b></button>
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
  <section className="subscription-history" aria-live="polite"><div className="heading"><div><span className="eyebrow">AKAUNTI YAKO</span><h3>Subscriptions zangu</h3><p>Unaweza kutumia Free wakati wowote. Historia ya Pro inaonekana hapa.</p></div></div>{historyLoading?<p>Inapakia historia ya subscriptions...</p>:historyMessage?<p>{historyMessage}</p>:history.length?history.map(item=><div className="admin-row" key={item.id}><div><b>{item.plan_code==="pro_monthly"||item.plan_code==="monthly"?"Pro Monthly":item.plan_code==="pro_yearly"||item.plan_code==="yearly"?"Pro Yearly":item.plan_code==="pro_lifetime"?"Pro Lifetime":item.plan_code}</b><small>{item.status.toUpperCase()} · Imeanzishwa: {item.starts_at?new Date(item.starts_at).toLocaleDateString():"—"} · Inaisha: {item.ends_at?new Date(item.ends_at).toLocaleDateString():"Bila mwisho"}</small></div></div>):<p>Bado huna historia ya malipo ya Pro. Mpango wako wa Free unapatikana bila malipo.</p>}</section>
  {message?<p className="admin-message">{message}</p>:null}
  <p className="plan-footnote">Bei zote ni TSh. <a href="/terms.html">Masharti ya matumizi</a> · <a href="/privacy.html">Sera ya faragha</a>.</p>
 </section>;
}
