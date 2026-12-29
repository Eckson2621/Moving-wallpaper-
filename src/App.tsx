import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, CloudRain, Crown, MapPin, Menu, Moon, Search, ShieldCheck, Sparkles, Sun, Wind } from "lucide-react";
import { supabase } from "./lib/supabase";
import MovingPreview from "./components/MovingPreview";
import AdminConsole from "./components/AdminConsole";
import SubscriptionPlans from "./components/SubscriptionPlans";
import SuperAdminDashboard from "./components/SuperAdminDashboard";
import { chooseMotionVariant, daypartLabel, getDaypart, weatherFromOpenMeteo, type MotionVariant, type WeatherKind, type Daypart } from "./lib/wallpaper-engine";

type Category = { id: string; slug: string; name: string; group_key?: string };
type Wallpaper = { id: string; title: string; description: string; preview_url: string | null; poster_url?: string | null; motion_url?: string | null; asset_path?: string | null; category_id: string; is_premium: boolean; is_dynamic?: boolean; is_call_theme?: boolean; mood_tags?: string[] };
type Card = { id: string; title: string; description: string; cat: string; preview: string | null; motion: string | null; premium: boolean; dynamic: boolean; tone: string; tags: string[]; callTheme?: boolean };
type PaymentInfo = { enabled:boolean; provider:string; recipient_name:string; recipient_number:string; instructions:string };
const defaultCats: Category[] = [
  ["female","Za kike","mood"],["male","Za kiume","mood"],["heroic","Kishujaa","mood"],["gentle","Upole","mood"],["romance","Mapenzi","emotion"],["sadness","Huzuni","emotion"],["happiness","Furaha","emotion"],["motivation","Motisha","emotion"],["african-history","Historia ya Afrika","history"],["african-tourism","Utalii wa Afrika","tourism"],["african-values","Maadili ya Afrika","culture"],["tanzania-dynamic","Tanzania Inayobadilika","dynamic"],["africa-east","Afrika Mashariki","region"],["africa-west","Afrika Magharibi","region"],["africa-north","Afrika Kaskazini","region"],["africa-central","Afrika ya Kati","region"],["africa-south","Afrika Kusini","region"],["call-screen","Call Screen Themes","call_theme"],["nature","Asili","nature"],["abstract","Abstract","art"],["luxury","Luxury","art"]
].map(([slug,name,group_key])=>({id:slug,slug,name,group_key}));
const demos: Card[] = [
  {id:"dar-night",title:"Dar es Salaam — Usiku",description:"Taa za jiji, magari yanayotembea na mwanga unaoakisi baharini.",cat:"tanzania-dynamic",preview:null,motion:null,premium:true,dynamic:true,tone:"night",tags:["Tanzania","Usiku","Jiji"]},
  {id:"zanzibar-blue",title:"Zanzibar — Mawimbi",description:"Mawimbi ya bahari, minazi na mawingu yanayosogea.",cat:"african-tourism",preview:null,motion:null,premium:true,dynamic:true,tone:"ocean",tags:["Zanzibar","Bahari","Utalii"]},
  {id:"kilimanjaro",title:"Kilimanjaro — Alfajiri",description:"Mawingu yanapita juu ya mlima na mwanga wa jua unabadilika.",cat:"tanzania-dynamic",preview:null,motion:null,premium:true,dynamic:true,tone:"mountain",tags:["Tanzania","Mlima","Asili"]},
  {id:"love",title:"Upendo wa Dhati",description:"Hisia za mapenzi katika mandhari ya machweo.",cat:"romance",preview:null,motion:null,premium:true,dynamic:false,tone:"love",tags:["Mapenzi","Mahaba"]},
  {id:"rain",title:"Mvua ya Tafakari",description:"Matone ya mvua na mwanga wa taa unaocheza kwenye kioo.",cat:"sadness",preview:null,motion:null,premium:true,dynamic:false,tone:"rain",tags:["Huzuni","Mvua"]},
  {id:"joy",title:"Sikukuu ya Furaha",description:"Rangi, ngoma na shangwe za pamoja.",cat:"happiness",preview:null,motion:null,premium:false,dynamic:false,tone:"joy",tags:["Furaha","Utamaduni"]},
  {id:"heritage",title:"Urithi wa Mashujaa",description:"Maktaba ya historia ya viongozi na makamanda wa Afrika.",cat:"african-history",preview:null,motion:null,premium:true,dynamic:false,tone:"hero",tags:["Historia","Afrika"]},
  {id:"values",title:"Utu na Mshikamano",description:"Maadili ya heshima, ukarimu na kusaidiana katika jamii.",cat:"african-values",preview:null,motion:null,premium:false,dynamic:false,tone:"culture",tags:["Maadili","Utu"]},
  {id:"serengeti",title:"Serengeti — Safari",description:"Wanyamapori wakitembea katika nyanda za savanna.",cat:"african-tourism",preview:null,motion:null,premium:true,dynamic:true,tone:"savanna",tags:["Serengeti","Wanyamapori"]},
  {id:"call-theme-demo",title:"Call Screen — Mwangaza",description:"Muonekano wa mandhari hai kwa skrini ya simu; upatikanaji hutegemea mfumo wa simu.",cat:"call-screen",preview:null,motion:null,premium:true,dynamic:false,tone:"neon",tags:["Call Screen","Theme"],callTheme:true}
];
const toneMap: Record<string,string> = { love:"love", romance:"love", sadness:"rain", happiness:"joy", heroic:"hero", "african-history":"hero", "african-values":"culture", "tanzania-dynamic":"night", "african-tourism":"savanna", nature:"ocean", luxury:"gold", abstract:"neon" };
function getRegionFromTimezone(zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""): string | null {
  if (/Africa\/(Dar_es_Salaam|Nairobi|Kampala|Kigali|Bujumbura|Addis_Ababa|Mogadishu|Djibouti|Khartoum)/.test(zone)) return "east";
  if (/Africa\/(Lagos|Accra|Abidjan|Dakar|Bamako|Lome|Niamey|Conakry)/.test(zone)) return "west";
  if (/Africa\/(Cairo|Tunis|Tripoli|Algiers|Casablanca)/.test(zone)) return "north";
  if (/Africa\/(Johannesburg|Windhoek|Gaborone|Maputo|Harare|Lusaka)/.test(zone)) return "south";
  if (/Africa\//.test(zone)) return "central";
  return null;
}
export default function App() {
  const [categories,setCategories] = useState<Category[]>(defaultCats);
  const [walls,setWalls] = useState<Card[]>(demos);
  const [variants,setVariants] = useState<Record<string,MotionVariant[]>>({});
  const [category,setCategory] = useState("all");
  const [query,setQuery] = useState("");
  const [mode,setMode] = useState<"smart_auto"|"manual">(()=>{try{return window.localStorage.getItem("mamu.mode")==="manual"?"manual":"smart_auto"}catch{return "smart_auto"}});
  const [lockedId,setLockedId] = useState<string|null>(()=>{try{return window.localStorage.getItem("mamu.locked-wallpaper")}catch{return null}});
  const [menu,setMenu] = useState(false);
  const [plans,setPlans] = useState(false);
  const [locationEnabled,setLocationEnabled] = useState(false);
  const [weather,setWeather] = useState<WeatherKind>("unknown");
  const [daypart,setDaypart] = useState<Daypart>(getDaypart(new Date().getHours()));
  const [region,setRegion] = useState<string|null>(getRegionFromTimezone());
  const [trial,setTrial] = useState(7);
  const [trialEndsAt,setTrialEndsAt] = useState<string|null>(null);
  const [trialStatus,setTrialStatus] = useState("checking");
  const [subscriptionEndsAt,setSubscriptionEndsAt] = useState<string|null>(null);
  const [paymentInfo,setPaymentInfo] = useState<PaymentInfo>({enabled:false,provider:"Mobile Money",recipient_name:"",recipient_number:"",instructions:"Malipo bado hayajawashwa."});
  const [paymentPlan,setPaymentPlan] = useState<"monthly"|"yearly">("monthly");
  const [currentPlan,setCurrentPlan] = useState<string>("free");
  const [payerPhone,setPayerPhone] = useState("");
  const [paymentReference,setPaymentReference] = useState("");
  const [paymentMessage,setPaymentMessage] = useState("");
  const [paymentSubmitting,setPaymentSubmitting] = useState(false);
  const [sessionReady,setSessionReady] = useState(false);
  useEffect(()=>{const timer=window.setInterval(()=>setDaypart(getDaypart(new Date().getHours())),60000);return()=>window.clearInterval(timer)},[]);
  useEffect(()=>{try{window.localStorage.setItem("mamu.mode",mode);if(lockedId)window.localStorage.setItem("mamu.locked-wallpaper",lockedId);else window.localStorage.removeItem("mamu.locked-wallpaper")}catch{}},[mode,lockedId]);
  useEffect(()=>{
    // The private admin route must not be silently converted into an anonymous customer session.
    if(window.location.pathname === "/admin" || window.location.pathname === "/super-admin" || !supabase)return;
    let active=true;
    (async()=>{
      const {data:{session:currentSession}}=await supabase.auth.getSession();
      if(!currentSession) await supabase.auth.signInAnonymously();
      const {data:{session:activeSession}}=await supabase.auth.getSession();
      if(!active)return;
      setSessionReady(true);
      try {
        const key = "mamu.device.token.v1";
        let deviceToken = window.localStorage.getItem(key);
        if (!deviceToken) { deviceToken = window.crypto.randomUUID(); window.localStorage.setItem(key, deviceToken); }
        const tracked = await supabase.functions.invoke("track-device", { body: { platform: "web", device_token: deviceToken, app_version: "0.2.0" } });
        if (tracked.error) console.warn("MAMU device registration:", tracked.error.message);
        const {data:deviceTrial}=await supabase.from("device_profiles").select("trial_started_at,trial_ends_at").eq("user_id",session.user.id).maybeSingle();
        if(deviceTrial?.trial_ends_at){setTrialEndsAt(deviceTrial.trial_ends_at);setTrialStatus(new Date(deviceTrial.trial_ends_at).getTime()>Date.now()?"trial_active":"trial_expired")}
      } catch { setTrialStatus("unavailable"); /* browsing remains available if trial service is temporarily offline */ }
      const [c,w,t,v,p,s]=await Promise.all([
        supabase.from("wallpaper_categories").select("id,slug,name,group_key").eq("is_active",true).order("sort_order"),
        supabase.from("wallpapers").select("id,title,description,preview_url,poster_url,motion_url,asset_path,category_id,is_premium,is_dynamic,is_call_theme,mood_tags").eq("is_published",true).order("sort_order"),
        supabase.from("app_settings").select("value").eq("key","trial_days").maybeSingle(),
        supabase.from("wallpaper_motion_variants").select("wallpaper_id,variant_code,asset_path,poster_path,time_windows,weather_conditions,region_codes,priority,is_active").eq("is_active",true),
        supabase.from("app_settings").select("value").eq("key","payment_instructions").maybeSingle(),
        supabase.from("subscriptions").select("plan_code,ends_at,status").eq("status","active").order("created_at",{ascending:false})
      ]);
      if(!active)return;
      if(c.data?.length)setCategories(c.data);
      if(w.data?.length){const cards=await Promise.all(w.data.map(async(item:Wallpaper)=>{let motion=item.motion_url??null;if(!motion&&item.asset_path){const signed=await supabase.storage.from("mamu-motion").createSignedUrl(item.asset_path,3600);motion=signed.data?.signedUrl??null;}const slug=c.data?.find((x:Category)=>x.id===item.category_id)?.slug??"abstract";return{id:item.id,title:item.title,description:item.description,cat:slug,preview:item.poster_url??item.preview_url,motion,premium:item.is_premium,dynamic:!!item.is_dynamic,callTheme:!!item.is_call_theme,tone:toneMap[slug]??"neon",tags:item.mood_tags??[]}}));setWalls(cards)}
      if(t.data?.value)setTrial(Number(t.data.value));
      if(p.data?.value)setPaymentInfo(p.data.value as PaymentInfo);
      const activeSubscription=s.data?.find((x:any)=>x.plan_code==="pro_lifetime"||!x.ends_at||new Date(x.ends_at).getTime()>Date.now());
      if(activeSubscription){setCurrentPlan(activeSubscription.plan_code??"free");setSubscriptionEndsAt(activeSubscription.ends_at??null)}
      if(v.data){const grouped:Record<string,MotionVariant[]>={};for(const raw of v.data as (MotionVariant & {wallpaper_id:string})[]){let row=raw;if(!row.asset_path.startsWith("https://")){const signed=await supabase.storage.from("mamu-motion").createSignedUrl(row.asset_path,3600);if(signed.data?.signedUrl)row={...row,asset_path:signed.data.signedUrl}}if(row.poster_path&&!row.poster_path.startsWith("https://")){const poster=supabase.storage.from("mamu-posters").getPublicUrl(row.poster_path);row={...row,poster_path:poster.data.publicUrl}}(grouped[row.wallpaper_id]??=[]).push(row)}setVariants(grouped)}
    })().catch(()=>{});
    return()=>{active=false};
  },[]);
  const refreshLocalWeather=useCallback(()=>{
    if(!navigator.geolocation)return;
    navigator.geolocation.getCurrentPosition(async({coords})=>{
      setLocationEnabled(true);
      try{
        const url=`https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}&longitude=${coords.longitude}&current=weather_code,temperature_2m&timezone=auto`;
        const response=await fetch(url);if(!response.ok)throw new Error("Weather unavailable");
        const data=await response.json();setWeather(weatherFromOpenMeteo(data.current?.weather_code));
        const zone=String(data.timezone??"");if(zone.startsWith("Africa/"))setRegion(getRegionFromTimezone(zone));
      }catch{setWeather("unknown")}
    },()=>setLocationEnabled(false),{enableHighAccuracy:false,timeout:10000,maximumAge:1800000});
  },[]);
  const enableLocation=()=>refreshLocalWeather();
  useEffect(()=>{
    if(!locationEnabled)return;
    const timer=window.setInterval(refreshLocalWeather,30*60*1000);
    return()=>window.clearInterval(timer);
  },[locationEnabled,refreshLocalWeather]);
  const submitPayment=async()=>{if(!supabase)return;if(!payerPhone.trim()||!paymentReference.trim()){setPaymentMessage("Jaza namba ya simu uliyolipia na transaction ID.");return}setPaymentSubmitting(true);const {data,error}=await supabase.functions.invoke("submit-payment",{body:{plan_code:paymentPlan,payer_phone:payerPhone.trim(),provider_reference:paymentReference.trim()}});setPaymentMessage(error?error.message:(data?.status==="pending_review"?"Ombi lako limepokelewa. Linasubiri uthibitisho wa Finance Admin.":"Ombi limetumwa."));if(!error){setPaymentReference("");}setPaymentSubmitting(false)};
  const visible=useMemo(()=>availableWalls.filter(w=>(category==="all"||w.cat===category)&&(mode!=="manual"||!lockedId||w.id===lockedId)&&(`${w.title} ${w.description} ${w.tags.join(" ")}`).toLowerCase().includes(query.toLowerCase())),[availableWalls,category,query,mode,lockedId]);
  const hasPremiumAccess=currentPlan==="pro_lifetime"||(trialStatus==="trial_active"&&!!trialEndsAt&&new Date(trialEndsAt).getTime()>Date.now())||!!(subscriptionEndsAt&&new Date(subscriptionEndsAt).getTime()>Date.now());
  const availableWalls=hasPremiumAccess?walls:walls.filter(w=>!w.premium).slice(0,30);
  const context={hour:mode==="smart_auto"?new Date().getHours():12,weather:mode==="smart_auto"?weather:"unknown" as WeatherKind,regionCode:mode==="smart_auto"?region:null};
  const label=daypartLabel(daypart);
  if (window.location.pathname === "/admin") return <AdminConsole/>;
  if (window.location.pathname === "/super-admin") return <AdminConsole/>;
  return <div className="shell"><header><a className="logo" href="#">✦ MAMU <small>FEEL EVERY MOMENT</small></a><button className="hamb" onClick={()=>setMenu(!menu)}><Menu/></button><nav className={menu?"show":""}><a href="#discover">Discover</a><a href="#collections">Africa</a><a href="#plans">Membership</a><button onClick={()=>document.getElementById("plans")?.scrollIntoView({behavior:"smooth"})}>Get Premium <Crown size={15}/></button></nav></header>
    <main><section className="hero"><div><span className="eyebrow">✳ MOVING WALLPAPERS · AFRICAN STORIES</span><h1>Feel every<br/><em>moment.</em></h1><p>MAMU inaleta simu yako hai kwa moving wallpapers zinazotembea: hisia, historia, utalii na tamaduni za Afrika. Si picha zinazoganda.</p><a className="btn" href="#discover">Explore moving wallpapers <ArrowRight size={17}/></a><div className="meta"><span><Wind/> Real motion previews</span><span><ShieldCheck/> Curated African stories</span><span><Sparkles/> {trialStatus==="trial_expired"?"Trial imeisha":trialStatus==="trial_active"?`${trial}-day free trial · hadi ${trialEndsAt?new Date(trialEndsAt).toLocaleDateString():""}`:"MAMU free preview"}</span></div></div><div className="heroPhones"><div className="orbit"/><div className="phone back motion-phone">DAR<br/>AT NIGHT</div><div className="phone front motion-phone">feel<br/>alive</div><label>✦ Motion, not still images</label></div></section>
      <div className="ticker">LOVE ✳ HAPPINESS ✳ AFRICAN HISTORY ✳ TOURISM ✳ CULTURE ✳ TANZANIA ✳</div>
      <section className="section" id="discover"><div className="heading"><div><span className="eyebrow">THE MOVING WALLPAPER UNIVERSE</span><h2>Choose your <em>feeling.</em></h2><p>Mandhari zinazosogea, hisia zinazobadilika na hadithi za bara letu.</p></div><label className="search"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tafuta wallpaper..."/></label></div>
        <div className="motion-controls"><div className="mode-switch"><button className={mode==="smart_auto"?"selected":""} onClick={()=>setMode("smart_auto")}><Sparkles size={14}/> Smart Auto</button><button className={mode==="manual"?"selected":""} onClick={()=>{setMode("manual");setLockedId(null)}}><Moon size={14}/> Manual / Lock</button></div><div className="context-status"><span><Sun size={14}/> {label}</span><span>{weather==="rain"||weather==="storm"?<CloudRain size={14}/>:<Wind size={14}/>} {weather==="unknown"?"Hali ya hewa haijaunganishwa":weather}</span><button onClick={enableLocation}><MapPin size={14}/> {locationEnabled?"Location enabled":"Enable local weather"}</button></div></div>
        <div className="categories" id="collections"><button className={category==="all"?"active":""} onClick={()=>setCategory("all")}>All collections</button>{categories.map(c=><button key={c.id} className={category===c.slug?"active":""} onClick={()=>setCategory(c.slug)}>{c.name}</button>)}</div>
        <div className="grid">{visible.map(w=>{const candidate=chooseMotionVariant(variants[w.id]??[],context);const variantUrl=candidate?.asset_path?.startsWith("https://")?candidate.asset_path:null;return <article className="wall" key={w.id}><MovingPreview title={w.title} tone={w.tone} motionUrl={variantUrl??w.motion} posterUrl={candidate?.poster_path??w.preview} daypart={mode==="smart_auto"?daypart:"noon"} weather={mode==="smart_auto"?weather:"unknown"} isDynamic={w.dynamic} locked={!hasPremiumAccess&&w.premium} onUnlock={()=>setPlans(true)}/><h3>{w.title}</h3><p>{w.description}</p><div className="wall-tags">{w.tags.map(tag=><span key={tag}>{tag}</span>)}{w.callTheme?<span>CALL THEME</span>:null}<b>{w.premium?"PREMIUM":"FREE"}</b></div><button className="lock-button" onClick={()=>{setMode("manual");setLockedId(lockedId===w.id?null:w.id)}}>{lockedId===w.id?"Unlock this wallpaper":"Lock this wallpaper"}</button></article>})}</div>{!hasPremiumAccess?<div className="free-ad-slot"><span>ADVERTISEMENT · TANGAZO</span><b>Nafasi ya tangazo la MAMU</b><small>Matangazo yataonyeshwa kwa akaunti za Free pekee.</small></div>:null}{!visible.length&&<p className="empty">Hakuna moving wallpaper hapa kwa sasa.</p>}
      </section>
      <section className="trial"><div><span className="eyebrow">START YOUR JOURNEY</span><h2>Siku 7 za kwanza,<br/><em>ni zawadi yetu.</em></h2><p>Chunguza makundi yote ya moving wallpapers, chagua hisia zako na ufurahie mandhari hai.</p></div><button className="btn" onClick={()=>document.getElementById("plans")?.scrollIntoView({behavior:"smooth"})}>See membership <ArrowRight/></button></section>
      <section id="plans" className="section plans"><div className="heading center"><div><span className="eyebrow">MAMU MEMBERSHIP</span><h2>Chagua <em>mpango wako.</em></h2><p>Jaribio la siku 7, kisha TSh 5,000 kwa siku 30 au TSh 50,000 kwa siku 365.</p><button className="btn" onClick={()=>setPlans(true)}>Angalia mipango na malipo</button></div></div></section>
    </main><footer><b>✦ MAMU</b><span>Android · iPhone · Web preview</span><span><a href="/privacy.html">Faragha</a> · <a href="/terms.html">Masharti</a> · <a href="/admin">Admin</a></span></footer>
    {plans&&<div className="overlay" onClick={()=>setPlans(false)}><div className="dialog" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setPlans(false)}>×</button><span className="eyebrow">MAMU MEMBERSHIP</span><h2>Chagua safari yako.</h2><p>{paymentInfo.enabled?"Malipo ya mkono: lipa kwa taarifa zilizo hapa chini, kisha tuma kumbukumbu ya muamala.":"Malipo bado hayajawashwa. Taarifa za kupokea fedha zitaonekana hapa baada ya Super Admin kuzisanidi."}</p><div className="prices"><button className={paymentPlan==="monthly"?"price-choice active":"price-choice"} onClick={()=>setPaymentPlan("monthly")}>Monthly<strong>TSh 5,000</strong><small>Siku 30</small></button><button className={paymentPlan==="yearly"?"price-choice active":"price-choice"} onClick={()=>setPaymentPlan("yearly")}>Yearly<strong>TSh 50,000</strong><small>Siku 365</small></button></div>{paymentInfo.enabled?<div className="payment-form"><p>Lipa kupitia <b>{paymentInfo.provider}</b></p><strong>{paymentInfo.recipient_name}</strong><h3>{paymentInfo.recipient_number}</h3><p>{paymentInfo.instructions}</p><label>Namba uliyotumia kulipia<input value={payerPhone} onChange={e=>setPayerPhone(e.target.value)} placeholder="+2557..."/></label><label>Transaction ID / kumbukumbu ya malipo<input value={paymentReference} onChange={e=>setPaymentReference(e.target.value)} placeholder="Ingiza namba ya muamala"/></label><button className="btn" disabled={paymentSubmitting} onClick={submitPayment}>{paymentSubmitting?"Inatuma...":"Tuma uthibitisho wa malipo"}</button>{paymentMessage?<p className="admin-message">{paymentMessage}</p>:null}</div>:<p className="warning">🔒 Malipo bado hayajawashwa. Taarifa za kupokea fedha zitaonekana hapa baada ya Super Admin kuzisanidi.</p>}<button className="btn" onClick={()=>setPlans(false)}>Funga</button></div></div>}
  </div>;
}
