import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Crown, Download, Menu, ShieldCheck, Sparkles, Wind } from "lucide-react";
import { supabase } from "./lib/supabase";
import MamuLiveExperience from "./components/MamuLiveExperience";
import AdminConsole from "./components/AdminConsole";
import SuperAdminDashboard from "./components/SuperAdminDashboard";
import SubscriptionPlans from "./components/SubscriptionPlans";
import { chooseMotionVariant, getDaypart, weatherFromOpenMeteo, type MotionVariant, type WeatherKind, type Daypart } from "./lib/wallpaper-engine";

type Category = { id: string; slug: string; name: string; group_key?: string };
type Wallpaper = { id: string; title: string; description: string; preview_url: string | null; poster_url?: string | null; motion_url?: string | null; asset_path?: string | null; content_type?: string; category_id: string; is_premium: boolean; is_dynamic?: boolean; is_call_theme?: boolean; mood_tags?: string[] };
type Card = { id: string; title: string; description: string; cat: string; preview: string | null; motion: string | null; mediaType?: "image"|"video"|"call_theme"; premium: boolean; dynamic: boolean; tone: string; tags: string[]; callTheme?: boolean };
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
  const [walls,setWalls] = useState<Card[]>([]);
  const [variants,setVariants] = useState<Record<string,MotionVariant[]>>({});
  const [language,setLanguage] = useState<"EN"|"SW">(()=>{try{return window.localStorage.getItem("mamu.language")==="SW"?"SW":"EN"}catch{return "EN"}});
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
  const [trial,setTrial] = useState(14);
  const [trialEndsAt,setTrialEndsAt] = useState<string|null>(null);
  const [trialStatus,setTrialStatus] = useState("checking");
  const [subscriptionEndsAt,setSubscriptionEndsAt] = useState<string|null>(null);
  const [currentPlan,setCurrentPlan] = useState<string>("free");
  const [freePlanSelected,setFreePlanSelected] = useState(()=>{try{return window.localStorage.getItem("mamu.plan.choice")==="free"}catch{return false}});
  const chooseFreePlan=()=>{setFreePlanSelected(true);try{window.localStorage.setItem("mamu.plan.choice","free");window.localStorage.setItem("mamu.plan.choice.at",String(Date.now()))}catch{}};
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
      metadata:{platform:(window as Window & {MamuNative?:unknown}).MamuNative?"android":"web"}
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
  useEffect(()=>{document.documentElement.lang=language==="SW"?"sw":"en";try{window.localStorage.setItem("mamu.language",language)}catch{}},[language]);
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
    const platform=(window as Window & {MamuNative?:unknown}).MamuNative?"android":"web";
    const syncNativeSession=(accessToken:string|null)=>{
      try{(window as Window & {MamuNative?:{setAccessToken:(token:string|null)=>void}}).MamuNative?.setAccessToken(accessToken)}catch{}
    };
    const {data:{subscription:authSubscription}}=client.auth.onAuthStateChange((_event,session)=>syncNativeSession(session?.access_token??null));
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
        syncNativeSession(activeSession.access_token);
        const {error:activityError}=await client.from("user_activity_events").insert({event_type:"app_open",metadata:{platform,version:"0.2.0"}});
        if(activityError)console.warn("MAMU activity history:",activityError.message);
        try {
          const key = "mamu.device.token.v1";
          let deviceToken = window.localStorage.getItem(key);
          if (!deviceToken) { deviceToken = window.crypto.randomUUID(); window.localStorage.setItem(key, deviceToken); }
          const tracked = await client.functions.invoke("track-device", { body: { platform, device_token: deviceToken, app_version: "0.2.0", timezone_name: Intl.DateTimeFormat().resolvedOptions().timeZone } });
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
          const trialResult = await client.functions.invoke("start-trial", { body: { platform, device_token: deviceToken, app_version: "0.2.0" } });
          if (trialResult.data?.trial_ends_at) setTrialEndsAt(trialResult.data.trial_ends_at);
          if (trialResult.data?.trial_days) setTrial(Number(trialResult.data.trial_days));
          hasTrialAccess=trialResult.data?.status==="trial_active" && !!trialResult.data?.trial_ends_at && new Date(trialResult.data.trial_ends_at).getTime()>Date.now();
          setTrialStatus(trialResult.data?.status ?? (trialResult.error ? "unavailable" : "unknown"));
        } catch { setTrialStatus("unavailable"); }
      } else {
        syncNativeSession(null);
        setTrialStatus("unavailable");
      }
      const [c,w,t,v,s]=await Promise.all([
        client.from("wallpaper_categories").select("id,slug,name,group_key").eq("is_active",true).order("sort_order"),
        client.from("wallpapers").select("id,title,description,preview_url,poster_url,motion_url,asset_path,content_type,category_id,is_premium,is_dynamic,is_call_theme,mood_tags").eq("is_published",true).order("sort_order"),
        client.from("app_settings").select("value").eq("key","trial_days").maybeSingle(),
        client.from("wallpaper_motion_variants").select("wallpaper_id,variant_code,asset_path,poster_path,time_windows,weather_conditions,region_codes,priority,is_active").eq("is_active",true),
        client.from("subscriptions").select("plan_code,ends_at,status,created_at").eq("status","active").order("created_at",{ascending:false})
      ]);
      if(!active)return;
      if(t.data?.value)setTrial(Number(t.data.value));
      const activeSubscription=s.data?.find((x:any)=>x.plan_code==="pro_lifetime"&&x.ends_at==null || ["monthly","yearly","pro_monthly","pro_yearly"].includes(x.plan_code)&&!!x.ends_at&&new Date(x.ends_at).getTime()>Date.now());
      let freeChoice=(()=>{try{return window.localStorage.getItem("mamu.plan.choice")==="free"}catch{return false}})();
      const freeChoiceAt=(()=>{try{return Number(window.localStorage.getItem("mamu.plan.choice.at")??0)}catch{return 0}})();
      if(activeSubscription?.created_at&&new Date(activeSubscription.created_at).getTime()>freeChoiceAt){freeChoice=false;try{window.localStorage.removeItem("mamu.plan.choice");window.localStorage.removeItem("mamu.plan.choice.at")}catch{};setFreePlanSelected(false)}
      const hasProAccess=!freeChoice&&(hasTrialAccess||!!activeSubscription);
      if(activeSubscription){setCurrentPlan(activeSubscription.plan_code??"free");setSubscriptionEndsAt(activeSubscription.ends_at??null)}
      if(w.data){const freeIds=new Set(w.data.filter((item:Wallpaper)=>!item.is_premium).slice(0,30).map((item:Wallpaper)=>item.id));const allowed=hasProAccess?w.data:w.data.filter((item:Wallpaper)=>!item.is_premium&&freeIds.has(item.id));const cards=await Promise.all(allowed.map(async(item:Wallpaper)=>{let motion=item.motion_url??null;const mediaType:"image"|"video"|"call_theme"=item.content_type==="image"?"image":item.content_type==="call_theme"?"call_theme":"video";if(mediaType!=="image"&&!motion&&item.asset_path){const signed=await client.storage.from("mamu-motion").createSignedUrl(item.asset_path,604800);motion=signed.data?.signedUrl??null;}const slug=c.data?.find((x:Category)=>x.id===item.category_id)?.slug??"abstract";return{id:item.id,title:item.title,description:item.description,cat:slug,preview:item.preview_url??item.poster_url??null,motion,mediaType,premium:item.is_premium,dynamic:!!item.is_dynamic,callTheme:!!item.is_call_theme,tone:toneMap[slug]??"neon",tags:item.mood_tags??[]}}));setWalls(cards)}
      if(v.data){const grouped:Record<string,MotionVariant[]>={};for(const raw of v.data as (MotionVariant & {wallpaper_id:string})[]){let row=raw;if(!row.asset_path.startsWith("https://")){const signed=await client.storage.from("mamu-motion").createSignedUrl(row.asset_path,604800);if(signed.data?.signedUrl)row={...row,asset_path:signed.data.signedUrl}}if(row.poster_path&&!row.poster_path.startsWith("https://")){const poster=client.storage.from("mamu-posters").getPublicUrl(row.poster_path);row={...row,poster_path:poster.data.publicUrl}}(grouped[row.wallpaper_id]??=[]).push(row)}setVariants(grouped)}
    })().catch(()=>{});
    return()=>{active=false;if(contextRefreshTimer)window.clearInterval(contextRefreshTimer);authSubscription.unsubscribe();syncNativeSession(null)};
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
  const hasPremiumAccess=!freePlanSelected&&(paidAccess||(trialStatus==="trial_active"&&!!trialEndsAt&&new Date(trialEndsAt).getTime()>Date.now()));
  const context={hour:mode==="smart_auto"?new Date().getHours():12,weather:mode==="smart_auto"?weather:"unknown" as WeatherKind,regionCode:mode==="smart_auto"?region:null};
  if (window.location.pathname === "/admin") return <AdminConsole/>;
  if (window.location.pathname === "/super-admin") return <SuperAdminDashboard/>;
  return <div className="shell"><header><a className="logo" href="#">✦ MAMU <small>FEEL EVERY MOMENT</small></a><button className="hamb" onClick={()=>setMenu(!menu)}><Menu/></button><nav className={menu?"show":""}><a href="#discover">{language==="SW"?"Gundua":"Discover"}</a><a href="#africa-context">{language==="SW"?"Afrika":"Africa"}</a><a href="#plans">{language==="SW"?"Uanachama":"Membership"}</a><div className="mamu-header-language"><button className={language==="EN"?"active":""} onClick={()=>setLanguage("EN")}>EN</button><span>|</span><button className={language==="SW"?"active":""} onClick={()=>setLanguage("SW")}>SW</button></div><a className="install-app super-admin-apk-link" href="https://github.com/Eckson2621/Moving-wallpaper-/releases/download/mamu-latest/MAMU-Super-Admin.apk" download><Download size={15}/> Pakua Super Admin APK</a>{!isInstalled?<button className="install-app" onClick={()=>void installMamu()}><Download size={15}/> Install MAMU</button>:null}<button onClick={()=>document.getElementById("plans")?.scrollIntoView({behavior:"smooth"})}>{language==="SW"?"Pata Pro":"Get Premium"} <Crown size={15}/></button></nav></header>{installHint?<div className="install-hint" role="status"><span>{installHint}</span><button onClick={()=>setInstallHint(null)} aria-label="Funga ujumbe">×</button></div>:null}
    <main><MamuLiveExperience
        walls={walls}
        variants={variants}
        context={context}
        daypart={daypart}
        weather={weather}
        mode={mode}
        locationEnabled={locationEnabled}
        onModeChange={next=>{setMode(next);if(next==="manual")setLockedId(null)}}
        onEnableLocation={enableLocation}
        language={language}
        onLanguageChange={setLanguage}
        hasPremiumAccess={hasPremiumAccess}
        onPremium={()=>document.getElementById("plans")?.scrollIntoView({behavior:"smooth"})}
        onLock={wall=>{setMode("manual");setLockedId(wall.id);if(supabase)void supabase.from("user_activity_events").insert({event_type:"wallpaper_locked",wallpaper_id:wall.id,category_slug:wall.cat,metadata:{platform:(window as Window & {MamuNative?:unknown}).MamuNative?"android":"web",mode:"manual"}}).then(({error})=>{if(error)console.warn("MAMU activity history:",error.message)})}}
        onPreview={recordWallpaperPreview}
      />

      <section className="hero"><div><span className="eyebrow">✳ AFRICAN NATURE · MOVING CALL SCREENS</span><h1>Feel every<br/><em>moment.</em></h1><p>{language==="SW"?"MAMU inaleta wallpapers hai za kuvutia kwenye skrini ya simu wakati wa kupiga au kupokea simu. Chagua video unayoipenda na uweke mandhari yako.":"MAMU brings beautiful moving wallpapers to your phone call experience. Browse the feed, preview a theme and make it yours."}</p><a className="btn" href="#discover">{language==="SW"?"Chunguza wallpapers hai":"Explore moving wallpapers"} <ArrowRight size={17}/></a><div className="meta"><span><Wind/> {language==="SW"?"Hakiki za mwendo halisi":"Real motion previews"}</span><span><ShieldCheck/> {language==="SW"?"Maudhui ya Afrika yaliyohakikiwa":"Curated African stories"}</span><span><Sparkles/> {trialStatus==="trial_expired"?(language==="SW"?"Muda wa majaribio umeisha":"Trial expired"):trialStatus==="trial_active"?`${trial}-day ${language==="SW"?"jaribio la bure · hadi":"free trial · until"} ${trialEndsAt?new Date(trialEndsAt).toLocaleDateString():""}`:(language==="SW"?"Hakiki ya bure ya MAMU":"MAMU free preview")}</span></div></div><div className="heroPhones"><div className="orbit"/><div className="phone back motion-phone">DAR<br/>AT NIGHT</div><div className="phone front motion-phone">feel<br/>alive</div><label>✦ African nature in motion</label></div></section>
            <section className="section" id="africa-context" aria-label="Maarifa ya Afrika kulingana na eneo">
        <div className="heading"><div><span className="eyebrow">MAMU AFRICA CONTEXT ENGINE</span><h2>{language==="SW"?"Karibu":"Welcome to"} <em>{africaCountryNames[africaContextLocation?.country_code ?? ""] ?? "Afrika"}.</em></h2><p>{language==="SW"?"Maarifa ya asili, historia na maadili yanayohusishwa na eneo lako, yakitolewa kwa muktadha na vyanzo vinavyoweza kukaguliwa.":"Discover nature, history and cultural knowledge connected to your region, with context and reviewable sources."}</p></div><span className="meta"><span><ShieldCheck/> {language==="SW"?"Eneo la jumla pekee":"Approximate region only"}</span></span></div>
        <div className="grid">{africaContext.slice(0,3).map(item=><article className="wall" key={item.id}><span className="eyebrow">{item.content_kind.toUpperCase()} · {item.locality_label ?? "AFRIKA"}</span><h3>{item.title}</h3><p>{item.summary}</p><a href={item.source_url} target="_blank" rel="noreferrer">Chanzo: {item.source_name} ↗</a></article>)}</div>
        {africaLiveReference?<article className="wall"><span className="eyebrow">MAREJEO YA SASA · LIVE REFERENCE</span><h3>{africaLiveReference.title}</h3><p>{africaLiveReference.summary}</p><a href={africaLiveReference.source_url} target="_blank" rel="noreferrer">Chanzo: {africaLiveReference.source_name} ↗</a></article>:null}
        {!africaContext.length?<p className="empty">{language==="SW"?"Maarifa ya eneo lako yataonekana hapa pindi muunganisho wa taarifa utakapopatikana.":"Regional insights will appear here when the content service is available."}</p>:null}
        <small className="meta">Muktadha hupangwa upya unapofungua programu na hurejelewa tena kila saa 24. Muhtasari wa nchi huletwa kutoka Wikipedia kama rejea ya ziada; taarifa za maadili na urithi hubaki chini ya uhariri na uhakiki wa vyanzo. Engine hutumia nchi/eneo linalokadiriwa kutoka timezone ya kifaa, si GPS sahihi. {africaContextUpdatedAt ? "Taarifa zimeletwa " + new Date(africaContextUpdatedAt).toLocaleString() + "." : ""}</small>
      </section>
      <section className="section mamu-membership-section" id="plans"><div className="heading"><div><span className="eyebrow">MAMU MEMBERSHIP</span><h2>{language==="SW"?"Chagua mpango wako":"Choose your plan"}</h2><p>{language==="SW"?"Fungua wallpapers na vipengele vya ziada vya MAMU.":"Unlock more wallpapers and MAMU features."}</p></div></div><SubscriptionPlans isFreeSelected={freePlanSelected} onChooseFree={chooseFreePlan}/></section><section className="trial"><div><span className="eyebrow">START YOUR JOURNEY</span><h2>{language==="SW"?<>Chagua Pro,<br/><em>pata siku 14 za kujaribu.</em></>:<>Choose Pro,<br/><em>try it free for 14 days.</em></>}</h2><p>{language==="SW"?"Jaribu wallpapers na vipengele vya Pro kabla ya kuchagua malipo.":"Explore Pro wallpapers and features before choosing a plan."}</p></div><button className="btn" onClick={()=>document.getElementById("plans")?.scrollIntoView({behavior:"smooth"})}>{language==="SW"?"Tazama mipango":"See membership"} <ArrowRight/></button></section>
      
    </main><footer><b>✦ MAMU</b><span>{language==="SW"?"Android · Hakiki ya simu · iOS bado inaendelea":"Android · Call preview · iOS support is still in progress"}</span><span><a href="/privacy.html">Faragha</a> · <a href="/terms.html">Masharti</a> · <a href="/admin">Admin</a></span></footer>

  </div>;
}
