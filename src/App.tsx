import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CloudRain, Crown, Download, MapPin, Menu, Moon, Search, ShieldCheck, Sparkles, Sun, Wind } from "lucide-react";
import { supabase } from "./lib/supabase";
import MovingPreview from "./components/MovingPreview";
import AdminConsole from "./components/AdminConsole";
import SuperAdminDashboard from "./components/SuperAdminDashboard";
import SubscriptionPlans from "./components/SubscriptionPlans";
import { chooseMotionVariant, daypartLabel, getDaypart, weatherFromOpenMeteo, type MotionVariant, type WeatherKind, type Daypart } from "./lib/wallpaper-engine";

type Category = { id: string; slug: string; name: string; group_key?: string };
type Wallpaper = { id: string; title: string; description: string; preview_url: string | null; poster_url?: string | null; motion_url?: string | null; asset_path?: string | null; category_id: string; is_premium: boolean; is_dynamic?: boolean; is_call_theme?: boolean; mood_tags?: string[] };
type Card = { id: string; title: string; description: string; cat: string; preview: string | null; motion: string | null; premium: boolean; dynamic: boolean; tone: string; tags: string[]; callTheme?: boolean };
const defaultCats: Category[] = [
  ["female","Za kike","mood"],["male","Za kiume","mood"],["heroic","Kishujaa","mood"],["gentle","Upole","mood"],["romance","Mapenzi","emotion"],["sadness","Huzuni","emotion"],["happiness","Furaha","emotion"],["motivation","Motisha","emotion"],["african-history","Historia ya Afrika","history"],["african-tourism","Utalii wa Afrika","tourism"],["african-values","Maadili ya Afrika","culture"],["tanzania-dynamic","Tanzania Inayobadilika","dynamic"],["africa-east","Afrika Mashariki","region"],["africa-west","Afrika Magharibi","region"],["africa-north","Afrika Kaskazini","region"],["africa-central","Afrika ya Kati","region"],["africa-south","Afrika Kusini","region"],["call-screen","Call Screen Themes","call_theme"],["nature","Asili ya Afrika","nature"],["african-wildlife","Wanyamapori wa Afrika","nature"],["african-landscapes","Mandhari ya Afrika","nature"],["african-forests-plants","Misitu na Mimea","nature"],["african-waterways","Mito na Maporomoko","nature"],["african-oceans-coasts","Bahari na Pwani","nature"],["african-skies-weather","Anga na Hali ya Hewa","nature"],["african-mountains-volcanoes","Milima na Volkano","nature"],["african-deserts","Majangwa ya Afrika","nature"],["abstract","Abstract","art"],["luxury","Luxury","art"]
].map(([slug,name,group_key])=>({id:slug,slug,name,group_key}));
const toneMap: Record<string,string> = { love:"love", romance:"love", sadness:"rain", happiness:"joy", heroic:"hero", "african-history":"hero", "african-values":"culture", "tanzania-dynamic":"night", "african-tourism":"savanna", nature:"savanna", "african-wildlife":"savanna", "african-landscapes":"savanna", "african-forests-plants":"ocean", "african-waterways":"ocean", "african-oceans-coasts":"ocean", "african-skies-weather":"night", "african-mountains-volcanoes":"hero", "african-deserts":"gold", luxury:"gold", abstract:"neon" };
function getRegionFromTimezone(zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""): string | null {
  if (/Africa\/(Dar_es_Salaam|Nairobi|Kampala|Kigali|Bujumbura|Addis_Ababa|Mogadishu|Djibouti|Khartoum)/.test(zone)) return "east";
  if (/Africa\/(Lagos|Accra|Abidjan|Dakar|Bamako|Lome|Niamey|Conakry)/.test(zone)) return "west";
  if (/Africa\/(Cairo|Tunis|Tripoli|Algiers|Casablanca)/.test(zone)) return "north";
  if (/Africa\/(Johannesburg|Windhoek|Gaborone|Maputo|Harare|Lusaka)/.test(zone)) return "south";
  if (/Africa\//.test(zone)) return "central";
  return null;
}
function getCountryFromTimezone(zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""): string | null {
  const map: Record<string,string> = {
    "Africa/Dar_es_Salaam":"TZ","Africa/Nairobi":"KE","Africa/Kampala":"UG","Africa/Kigali":"RW","Africa/Bujumbura":"BI",
    "Africa/Addis_Ababa":"ET","Africa/Mogadishu":"SO","Africa/Djibouti":"DJ","Africa/Khartoum":"SD",
    "Africa/Lagos":"NG","Africa/Accra":"GH","Africa/Dakar":"SN","Africa/Abidjan":"CI","Africa/Bamako":"ML",
    "Africa/Lome":"TG","Africa/Niamey":"NE","Africa/Conakry":"GN","Africa/Freetown":"SL","Africa/Monrovia":"LR",
    "Africa/Cairo":"EG","Africa/Tunis":"TN","Africa/Tripoli":"LY","Africa/Algiers":"DZ","Africa/Casablanca":"MA",
    "Africa/Johannesburg":"ZA","Africa/Windhoek":"NA","Africa/Gaborone":"BW","Africa/Maputo":"MZ","Africa/Harare":"ZW",
    "Africa/Lusaka":"ZM","Africa/Lubumbashi":"CD","Africa/Kinshasa":"CD","Africa/Brazzaville":"CG","Africa/Libreville":"GA",
    "Africa/Douala":"CM","Africa/Bangui":"CF","Africa/Ndjamena":"TD","Africa/Luanda":"AO","Africa/Blantyre":"MW"
  };
  return map[zone] ?? null;
}
type AfricaContextItem = { id:string; title:string; summary:string; body:string; content_kind:string; source_name:string; source_url:string; locality_label:string|null; region_slug:string|null; verified_at:string; };
type AfricaLiveReference = { title:string; summary:string; source_name:string; source_url:string; source_updated_at:string|null; note:string; };
type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }> };
export default function App() {
  const [categories,setCategories] = useState<Category[]>(defaultCats);
  const [walls,setWalls] = useState<Card[]>([]);
  const [variants,setVariants] = useState<Record<string,MotionVariant[]>>({});
  const [category,setCategory] = useState("all");
  const [query,setQuery] = useState("");
  const [mode,setMode] = useState<"smart_auto"|"manual">(()=>{try{return window.localStorage.getItem("mamu.mode")==="manual"?"manual":"smart_auto"}catch{return "smart_auto"}});
  const [lockedId,setLockedId] = useState<string|null>(()=>{try{return window.localStorage.getItem("mamu.locked-wallpaper")}catch{return null}});
  const [menu,setMenu] = useState(false);
  const [locationEnabled,setLocationEnabled] = useState(false);
  const [weather,setWeather] = useState<WeatherKind>("unknown");
  const [daypart,setDaypart] = useState<Daypart>(getDaypart(new Date().getHours()));
  const [region,setRegion] = useState<string|null>(getRegionFromTimezone());
  const [africaContext,setAfricaContext] = useState<AfricaContextItem[]>([]);
  const [africaContextLocation,setAfricaContextLocation] = useState<{country_code:string|null;region_slug:string|null;locality_label:string|null}|null>(null);
  const [africaContextUpdatedAt,setAfricaContextUpdatedAt] = useState<string|null>(null);
  const [africaLiveReference,setAfricaLiveReference] = useState<AfricaLiveReference|null>(null);
  const africaCountryNames: Record<string,string> = { TZ:"Tanzania",KE:"Kenya",UG:"Uganda",RW:"Rwanda",BI:"Burundi",ET:"Ethiopia",SO:"Somalia",NG:"Nigeria",GH:"Ghana",SN:"Senegal",ZA:"Afrika Kusini",EG:"Misri",MA:"Morocco",CD:"DR Congo",ZM:"Zambia",ZW:"Zimbabwe",MZ:"Mozambique",NA:"Namibia",BW:"Botswana",CM:"Cameroon" };
  const [trial,setTrial] = useState(7);
  const [trialEndsAt,setTrialEndsAt] = useState<string|null>(null);
  const [trialStatus,setTrialStatus] = useState("checking");
  const [subscriptionEndsAt,setSubscriptionEndsAt] = useState<string|null>(null);
  const [currentPlan,setCurrentPlan] = useState<string>("free");
  const [installPrompt,setInstallPrompt] = useState<BeforeInstallPromptEvent|null>(null);
  const [isInstalled,setIsInstalled] = useState(()=>window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & {standalone?:boolean}).standalone === true);
  const [installHint,setInstallHint] = useState<string|null>(null);
  const previewedWallpapers = useRef<Set<string>>(new Set());
  const recordWallpaperPreview = useCallback((wallpaperId:string,categorySlug:string) => {
    if(!supabase || previewedWallpapers.current.has(wallpaperId))return;
    previewedWallpapers.current.add(wallpaperId);
    void supabase.from("user_activity_events").insert({
      event_type:"wallpaper_previewed",
      wallpaper_id:wallpaperId,
      category_slug:categorySlug,
      metadata:{platform:"web"}
    }).then(({error})=>{if(error){previewedWallpapers.current.delete(wallpaperId);console.warn("MAMU preview history:",error.message)}});
  },[]);
  useEffect(()=>{
    const onBeforeInstall=(event:Event)=>{event.preventDefault();setInstallPrompt(event as BeforeInstallPromptEvent)};
    const onInstalled=()=>{setIsInstalled(true);setInstallPrompt(null);setInstallHint("MAMU imeongezwa kwenye kifaa chako.")};
    window.addEventListener("beforeinstallprompt",onBeforeInstall);
    window.addEventListener("appinstalled",onInstalled);
    return()=>{window.removeEventListener("beforeinstallprompt",onBeforeInstall);window.removeEventListener("appinstalled",onInstalled)};
  },[]);
  const installMamu=async()=>{
    if(installPrompt){
      await installPrompt.prompt();
      const choice=await installPrompt.userChoice;
      if(choice.outcome==="accepted")setInstallHint("MAMU imeongezwa kwenye kifaa chako.");
      setInstallPrompt(null);
      return;
    }
    if(/iphone|ipad|ipod/i.test(navigator.userAgent))setInstallHint("Kwenye iPhone/iPad: bonyeza Share, kisha chagua Add to Home Screen.");
    else setInstallHint("Fungua menyu ya kivinjari (⋮ au ⋯), kisha chagua Install MAMU au Install this site as an app.");
  };
  useEffect(()=>{const timer=window.setInterval(()=>setDaypart(getDaypart(new Date().getHours())),60000);return()=>window.clearInterval(timer)},[]);
  useEffect(()=>{try{window.localStorage.setItem("mamu.mode",mode);if(lockedId)window.localStorage.setItem("mamu.locked-wallpaper",lockedId);else window.localStorage.removeItem("mamu.locked-wallpaper")}catch{}},[mode,lockedId]);
  useEffect(()=>{
    // The private admin route must not be silently converted into an anonymous customer session.
    if(window.location.pathname === "/admin" || window.location.pathname === "/super-admin")return;
    const client=supabase;
    if(!client)return;
    let active=true;
    let contextRefreshTimer:number|undefined;
    let hasTrialAccess=false;
    (async()=>{
      const {data:{session:currentSession}}=await client.auth.getSession();
      let activeSession=currentSession;
      if(!activeSession){
        const {data:anonymous,error:anonymousError}=await client.auth.signInAnonymously();
        activeSession=anonymous.session;
        if(anonymousError)setTrialStatus("unavailable");
      }
      if(!active)return;
      if(activeSession){
        const {error:activityError}=await client.from("user_activity_events").insert({event_type:"app_open",metadata:{platform:"web",version:"0.2.0"}});
        if(activityError)console.warn("MAMU activity history:",activityError.message);
        try {
          const key = "mamu.device.token.v1";
          let deviceToken = window.localStorage.getItem(key);
          if (!deviceToken) { deviceToken = window.crypto.randomUUID(); window.localStorage.setItem(key, deviceToken); }
          const tracked = await client.functions.invoke("track-device", { body: { platform: "web", device_token: deviceToken, app_version: "0.2.0", timezone_name: Intl.DateTimeFormat().resolvedOptions().timeZone } });
          if (tracked.error) console.warn("MAMU device registration:", tracked.error.message);
          const syncAfricaContext = async () => {
            const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
            const contextResult = await client.functions.invoke("africa-context-engine", { body: { timezone_name: timezone, country_code: getCountryFromTimezone(timezone), region_slug: getRegionFromTimezone(timezone), location_source: "timezone" } });
            if (!active) return;
            if (!contextResult.error && contextResult.data?.status === "ok") {
              setAfricaContext(contextResult.data.items ?? []);
              setAfricaContextLocation(contextResult.data.location ?? null);
              setAfricaContextUpdatedAt(contextResult.data.generated_at ?? new Date().toISOString());
              setAfricaLiveReference(contextResult.data.live_reference ?? null);
            } else if (contextResult.error) console.warn("MAMU African context engine:", contextResult.error.message);
          };
          await syncAfricaContext();
          contextRefreshTimer=window.setInterval(()=>{void syncAfricaContext()},24*60*60*1000);
          const trialResult = await client.functions.invoke("start-trial", { body: { platform: "web", device_token: deviceToken, app_version: "0.2.0" } });
          if (trialResult.data?.trial_ends_at) setTrialEndsAt(trialResult.data.trial_ends_at);
          if (trialResult.data?.trial_days) setTrial(Number(trialResult.data.trial_days));
          hasTrialAccess=trialResult.data?.status==="trial_active" && !!trialResult.data?.trial_ends_at && new Date(trialResult.data.trial_ends_at).getTime()>Date.now();
          setTrialStatus(trialResult.data?.status ?? (trialResult.error ? "unavailable" : "unknown"));
        } catch { setTrialStatus("unavailable"); }
      } else {
        setTrialStatus("unavailable");
      }
      const [c,w,t,v,s]=await Promise.all([
        client.from("wallpaper_categories").select("id,slug,name,group_key").eq("is_active",true).order("sort_order"),
        client.from("wallpapers").select("id,title,description,preview_url,poster_url,motion_url,asset_path,category_id,is_premium,is_dynamic,is_call_theme,mood_tags").eq("is_published",true).eq("is_call_theme",true).order("sort_order"),
        client.from("app_settings").select("value").eq("key","trial_days").maybeSingle(),
        client.from("wallpaper_motion_variants").select("wallpaper_id,variant_code,asset_path,poster_path,time_windows,weather_conditions,region_codes,priority,is_active").eq("is_active",true),
        client.from("subscriptions").select("plan_code,ends_at,status").eq("status","active").order("created_at",{ascending:false})
      ]);
      if(!active)return;
      if(c.data?.length)setCategories(c.data);
      if(t.data?.value)setTrial(Number(t.data.value));
      const activeSubscription=s.data?.find((x:any)=>x.plan_code==="pro_lifetime"&&x.ends_at==null || ["monthly","yearly","pro_monthly","pro_yearly"].includes(x.plan_code)&&!!x.ends_at&&new Date(x.ends_at).getTime()>Date.now());
      const hasProAccess=hasTrialAccess||!!activeSubscription;
      if(activeSubscription){setCurrentPlan(activeSubscription.plan_code??"free");setSubscriptionEndsAt(activeSubscription.ends_at??null)}
      if(w.data){const freeIds=new Set(w.data.filter((item:Wallpaper)=>!item.is_premium).slice(0,30).map((item:Wallpaper)=>item.id));const allowed=hasProAccess?w.data:w.data.filter((item:Wallpaper)=>item.is_premium||freeIds.has(item.id));const cards=await Promise.all(allowed.map(async(item:Wallpaper)=>{let motion=item.motion_url??null;if(!motion&&item.asset_path){const signed=await client.storage.from("mamu-motion").createSignedUrl(item.asset_path,3600);motion=signed.data?.signedUrl??null;}const slug=c.data?.find((x:Category)=>x.id===item.category_id)?.slug??"abstract";return{id:item.id,title:item.title,description:item.description,cat:slug,preview:item.poster_url??item.preview_url,motion,premium:item.is_premium,dynamic:!!item.is_dynamic,callTheme:!!item.is_call_theme,tone:toneMap[slug]??"neon",tags:item.mood_tags??[]}}));setWalls(cards)}
      if(v.data){const grouped:Record<string,MotionVariant[]>={};for(const raw of v.data as (MotionVariant & {wallpaper_id:string})[]){let row=raw;if(!row.asset_path.startsWith("https://")){const signed=await client.storage.from("mamu-motion").createSignedUrl(row.asset_path,3600);if(signed.data?.signedUrl)row={...row,asset_path:signed.data.signedUrl}}if(row.poster_path&&!row.poster_path.startsWith("https://")){const poster=client.storage.from("mamu-posters").getPublicUrl(row.poster_path);row={...row,poster_path:poster.data.publicUrl}}(grouped[row.wallpaper_id]??=[]).push(row)}setVariants(grouped)}
    })().catch(()=>{});
    return()=>{active=false;if(contextRefreshTimer)window.clearInterval(contextRefreshTimer)};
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
  const paidAccess=currentPlan==="pro_lifetime"&&!subscriptionEndsAt||(["monthly","yearly","pro_monthly","pro_yearly"].includes(currentPlan)&&!!subscriptionEndsAt&&new Date(subscriptionEndsAt).getTime()>Date.now());
  const hasPremiumAccess=paidAccess||(trialStatus==="trial_active"&&!!trialEndsAt&&new Date(trialEndsAt).getTime()>Date.now());
  const availableWalls=walls;
  const visible=useMemo(()=>availableWalls.filter(w=>(category==="all"||w.cat===category)&&(mode!=="manual"||!lockedId||w.id===lockedId)&&(`${w.title} ${w.description} ${w.tags.join(" ")}`).toLowerCase().includes(query.toLowerCase())),[availableWalls,category,query,mode,lockedId]);
  const context={hour:mode==="smart_auto"?new Date().getHours():12,weather:mode==="smart_auto"?weather:"unknown" as WeatherKind,regionCode:mode==="smart_auto"?region:null};
  const label=daypartLabel(daypart);
  if (window.location.pathname === "/admin") return <AdminConsole/>;
  if (window.location.pathname === "/super-admin") return <SuperAdminDashboard/>;
  return <div className="shell"><header><a className="logo" href="#">✦ MAMU <small>FEEL EVERY MOMENT</small></a><button className="hamb" onClick={()=>setMenu(!menu)}><Menu/></button><nav className={menu?"show":""}><a href="#discover">Discover</a><a href="#collections">Africa</a><a href="#discover">Membership</a>{!isInstalled?<button className="install-app" onClick={()=>void installMamu()}><Download size={15}/> Install MAMU</button>:null}<button onClick={()=>document.getElementById("discover")?.scrollIntoView({behavior:"smooth"})}>Get Premium <Crown size={15}/></button></nav></header>{installHint?<div className="install-hint" role="status"><span>{installHint}</span><button onClick={()=>setInstallHint(null)} aria-label="Funga ujumbe">×</button></div>:null}
    <main><section className="hero"><div><span className="eyebrow">✳ AFRICAN NATURE · MOVING CALL SCREENS</span><h1>Feel every<br/><em>moment.</em></h1><p>MAMU inaleta uzuri wa asili ya Afrika kwenye skrini ya simu wakati wa kupiga au kupokea simu: wanyamapori, savanna, misitu, milima, mito, bahari na anga.</p><a className="btn" href="#discover">Explore moving wallpapers <ArrowRight size={17}/></a><div className="meta"><span><Wind/> Real motion previews</span><span><ShieldCheck/> Curated African stories</span><span><Sparkles/> {trialStatus==="trial_expired"?"Trial imeisha":trialStatus==="trial_active"?`${trial}-day free trial · hadi ${trialEndsAt?new Date(trialEndsAt).toLocaleDateString():""}`:"MAMU free preview"}</span></div></div><div className="heroPhones"><div className="orbit"/><div className="phone back motion-phone">DAR<br/>AT NIGHT</div><div className="phone front motion-phone">feel<br/>alive</div><label>✦ African nature in motion</label></div></section>
      <section className="section" id="discover"><div className="heading"><div><span className="eyebrow">MAMU · MOVING WALLPAPER COLLECTIONS</span><h2>Chagua hisia au <em>mandhari.</em></h2><p>Chagua aina moja, kisha telezesha wallpapers kushoto au kulia bila kushuka ukurasa mrefu.</p></div><label className="search"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tafuta wallpaper..."/></label></div>
        <div className="motion-controls"><div className="mode-switch"><button className={mode==="smart_auto"?"selected":""} onClick={()=>setMode("smart_auto")}><Sparkles size={14}/> Smart Auto</button><button className={mode==="manual"?"selected":""} onClick={()=>{setMode("manual");setLockedId(null)}}><Moon size={14}/> Manual / Lock</button></div><div className="context-status"><span><Sun size={14}/> {label}</span><span>{weather==="rain"||weather==="storm"?<CloudRain size={14}/>:<Wind size={14}/>} {weather==="unknown"?"Hali ya hewa haijaunganishwa":weather}</span><button onClick={enableLocation}><MapPin size={14}/> {locationEnabled?"Location enabled":"Enable local weather"}</button></div></div>
        <div className="collection-heading" id="collections"><div><span className="eyebrow">CHAGUA HISIA AU MANDHARI</span><h3>{category==="all"?"Makusanyo yote":categories.find(c=>c.slug===category)?.name??"Makusanyo"}</h3><p>Telezesha kushoto au kulia kuchagua aina nyingine.</p></div>{category!=="all"?<button className="collection-back" onClick={()=>setCategory("all")}>← Makusanyo yote</button>:null}</div><div className="category-rail" role="tablist" aria-label="Aina za moving wallpaper"><button role="tab" aria-selected={category==="all"} className={category==="all"?"active":""} onClick={()=>setCategory("all")}><b>✦</b><span>Yote</span></button>{categories.map(c=><button role="tab" aria-selected={category===c.slug} key={c.id} className={category===c.slug?"active":""} onClick={()=>setCategory(c.slug)}><b>{c.group_key==="emotion"?"♡":c.group_key==="nature"?"✺":c.group_key==="history"?"⌂":c.group_key==="tourism"?"⌖":"✧"}</b><span>{c.name}</span></button>)}</div>
        {category!=="all"?<div className="collection-plans"><span className="eyebrow">SUBSCRIPTION KABLA YA KUCHAGUA</span><SubscriptionPlans/></div>:null}<div className="wallpaper-rail" aria-label="Moving wallpapers; telezesha kushoto au kulia">{visible.map(w=>{const candidate=chooseMotionVariant(variants[w.id]??[],context);const variantUrl=candidate?.asset_path?.startsWith("https://")?candidate.asset_path:null;return <article className="wall" key={w.id}><MovingPreview title={w.title} tone={w.tone} motionUrl={variantUrl??w.motion} posterUrl={candidate?.poster_path??w.preview} daypart={mode==="smart_auto"?daypart:"noon"} weather={mode==="smart_auto"?weather:"unknown"} isDynamic={w.dynamic} locked={!hasPremiumAccess&&w.premium} onUnlock={()=>document.getElementById("plans")?.scrollIntoView({behavior:"smooth"})} onPreview={()=>recordWallpaperPreview(w.id,w.cat)}/><h3>{w.title}</h3><p>{w.description}</p><div className="wall-tags">{w.tags.map(tag=><span key={tag}>{tag}</span>)}{w.callTheme?<span>CALL THEME</span>:null}<b>{w.premium?"PREMIUM":"FREE"}</b></div><button className="lock-button" onClick={()=>{const unlocking=lockedId===w.id;setMode("manual");setLockedId(unlocking?null:w.id);if(supabase)void supabase.from("user_activity_events").insert({event_type:unlocking?"wallpaper_unlocked":"wallpaper_locked",wallpaper_id:w.id,category_slug:w.cat,metadata:{platform:"web",mode:"manual"}}).then(({error})=>{if(error)console.warn("MAMU activity history:",error.message)})}}>{lockedId===w.id?"Unlock this wallpaper":"Lock this wallpaper"}</button></article>})}</div>{!hasPremiumAccess?<div className="free-ad-slot"><span>ADVERTISEMENT · TANGAZO</span><b>Nafasi ya tangazo la MAMU</b><small>Matangazo yataonyeshwa kwa akaunti za Free pekee.</small></div>:null}{!visible.length&&<p className="empty">Hakuna moving wallpaper hapa kwa sasa.</p>}
      </section>
      <section className="section" id="africa-context" aria-label="Maarifa ya Afrika kulingana na eneo">
        <div className="heading"><div><span className="eyebrow">MAMU AFRICA CONTEXT ENGINE · FIRST PRIORITY</span><h2>Karibu <em>{africaCountryNames[africaContextLocation?.country_code ?? ""] ?? "Afrika"}.</em></h2><p>Maarifa ya asili, historia na maadili yanayohusishwa na eneo lako, yakitolewa kwa muktadha na vyanzo vinavyoweza kukaguliwa.</p></div><span className="meta"><span><ShieldCheck/> Eneo la jumla pekee</span></span></div>
        <div className="grid">{africaContext.slice(0,3).map(item=><article className="wall" key={item.id}><span className="eyebrow">{item.content_kind.toUpperCase()} · {item.locality_label ?? "AFRIKA"}</span><h3>{item.title}</h3><p>{item.summary}</p><a href={item.source_url} target="_blank" rel="noreferrer">Chanzo: {item.source_name} ↗</a></article>)}</div>
        {africaLiveReference?<article className="wall"><span className="eyebrow">MAREJEO YA SASA · LIVE REFERENCE</span><h3>{africaLiveReference.title}</h3><p>{africaLiveReference.summary}</p><a href={africaLiveReference.source_url} target="_blank" rel="noreferrer">Chanzo: {africaLiveReference.source_name} ↗</a></article>:null}
        {!africaContext.length?<p className="empty">Maarifa ya eneo lako yataonekana hapa pindi muunganisho wa taarifa utakapopatikana.</p>:null}
        <small className="meta">Muktadha hupangwa upya unapofungua programu na hurejelewa tena kila saa 24. Muhtasari wa nchi huletwa kutoka Wikipedia kama rejea ya ziada; taarifa za maadili na urithi hubaki chini ya uhariri na uhakiki wa vyanzo. Engine hutumia nchi/eneo linalokadiriwa kutoka timezone ya kifaa, si GPS sahihi. {africaContextUpdatedAt ? "Taarifa zimeletwa " + new Date(africaContextUpdatedAt).toLocaleString() + "." : ""}</small>
      </section>
      <section className="trial"><div><span className="eyebrow">START YOUR JOURNEY</span><h2>Chagua Pro,<br/><em>pata siku 7 bure.</em></h2><p>Jaribu wallpapers zote, AI na vipengele vya Pro kwa siku saba kabla ya kuchagua malipo.</p></div><button className="btn" onClick={()=>document.getElementById("discover")?.scrollIntoView({behavior:"smooth"})}>See membership <ArrowRight/></button></section>
      
    </main><footer><b>✦ MAMU</b><span>Android Call Screen · Web preview · iOS preview only (Call Screen system support limited)</span><span><a href="/privacy.html">Faragha</a> · <a href="/terms.html">Masharti</a> · <a href="/admin">Admin</a></span></footer>

  </div>;
}
