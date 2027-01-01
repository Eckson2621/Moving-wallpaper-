import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import SuperAdminManagement from "./SuperAdminManagement";
import { LayoutDashboard, Home, Users, CreditCard, Crown, Image, ShieldCheck, Settings, Menu, X, ExternalLink, Eye, EyeOff, RefreshCw, LogOut, Download } from "lucide-react";

type Device = { user_id: string; email: string | null; platform: string | null; app_version: string | null; trial_started_at: string | null; trial_ends_at: string | null; created_at: string; last_seen_at: string | null };
type Subscription = { id: string; user_id: string; email: string | null; plan_code: string; amount_tzs: number; status: string; starts_at: string | null; ends_at: string | null; created_at: string };
type Payment = { id: string; user_id: string; email: string | null; subscription_id: string; amount_tzs: number; currency: string; provider: string; provider_reference: string | null; payer_phone: string | null; status: string; submitted_at: string; reviewed_at: string | null; review_note: string | null };
type Dashboard = { summary: { registered_devices: number; active_subscriptions: number; pending_payments: number; confirmed_payments: number }; devices: Device[]; subscriptions: Subscription[]; payments: Payment[] };
type ImportResult = { slug: string; status: string; title?: string; creator?: string; licence?: string; error?: string };
type QueuedWallpaper = { id:string; slug:string; title:string; description:string; category:string; location:string; source_url:string; preview_url:string; creator:string; credit:string; license_name:string; license_url:string; duration_seconds:number|null; width:number; height:number; mime:string; created_at:string };
const money = (amount: number) => `TSh ${Number(amount || 0).toLocaleString("en-US")}`;
const date = (value: string | null) => value ? new Date(value).toLocaleString() : "—";

export default function SuperAdminDashboard() {
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState("mwalimueckson2104@gmail.com");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [message, setMessage] = useState("Inakagua akaunti ya Super Admin...");
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"overview" | "devices" | "subscriptions" | "payments" | "import" | "management">("overview");
  const importing = false;
  const [importMessage, setImportMessage] = useState("Bado hujaanzisha uingizaji.");
  const [importResults, setImportResults] = useState<ImportResult[]>([]);
  const [queuedWallpapers, setQueuedWallpapers] = useState<QueuedWallpaper[]>([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [reviewingSlug, setReviewingSlug] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<(Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }> }) | null>(() => window.__mamuInstallPrompt ?? null);
  const [installMessage, setInstallMessage] = useState<string | null>(null);
  const [isInstalled, setIsInstalled] = useState(() => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
  const [installing, setInstalling] = useState(false);
  const dashboardRequest = useRef<Promise<void> | null>(null);
  const authGeneration = useRef(0);

  const loadDashboard = useCallback((): Promise<void> => {
    if (!supabase) { setMessage("Supabase haijaunganishwa."); return Promise.resolve(); }
    // Both the auth listener and the login handler can request a refresh at once.
    // Share the same request so neither caller accidentally skips or masks the result.
    if (dashboardRequest.current) return dashboardRequest.current;
    const requestGeneration = authGeneration.current;
    setLoading(true);
    const request = (async () => {
      try {
        const { data, error } = await supabase.functions.invoke("super-admin-dashboard", { body: {} });
        if (requestGeneration !== authGeneration.current) return;
        if (error || data?.error) {
          let detail = error?.message ?? data?.error ?? "hitilafu isiyojulikana";
          const context = error && "context" in error ? error.context : null;
          if (context instanceof Response) {
            try {
              const payload = await context.clone().json();
              detail = payload?.error ?? payload?.message ?? detail;
            } catch { /* Keep the original Functions error when the response is not JSON. */ }
          }
          setDashboard(null);
          setMessage(data?.error === "super_admin_required" ? "Akaunti hii haina ruhusa ya Super Admin." : data?.error === "permanent_admin_identity_required" ? "Tumia akaunti ya kudumu ya msimamizi, si session ya mgeni." : `Imeshindikana kupakia dashboard: ${detail}`);
        } else {
          setDashboard(data as Dashboard);
          setMessage("Uthibitisho wa Super Admin umekamilika. Takwimu zimepakiwa.");
        }
      } catch (error) {
        if (requestGeneration === authGeneration.current) {
          setDashboard(null);
          setMessage(`Imeshindikana kupakia dashboard: ${error instanceof Error ? error.message : "tatizo la mtandao"}`);
        }
      } finally {
        if (requestGeneration === authGeneration.current) setLoading(false);
      }
    })();
    dashboardRequest.current = request;
    void request.finally(() => {
      if (dashboardRequest.current === request) dashboardRequest.current = null;
    });
    return request;
  }, []);

  useEffect(() => {
    const previousTitle = document.title;
    const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const previousManifest = manifest?.getAttribute("href") ?? null;
    if (manifest) manifest.href = "/super-admin.webmanifest";
    document.title = "MAMU Super Admin";
    const onBeforeInstall = () => { if (window.__mamuInstallPrompt) setInstallPrompt(window.__mamuInstallPrompt); };
    const onInstalled = () => { setIsInstalled(true); setInstallPrompt(null); setInstallMessage("MAMU Super Admin imeongezwa kwenye kifaa hiki."); };
    window.addEventListener("mamu:beforeinstallprompt", onBeforeInstall);
    onBeforeInstall();
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("mamu:beforeinstallprompt", onBeforeInstall); window.removeEventListener("appinstalled", onInstalled); if (manifest && previousManifest) manifest.href = previousManifest; document.title = previousTitle; };
  }, []);

  const installSuperAdmin = async () => {
    if (installing) return;
    if (isInstalled) {
      setInstallMessage("MAMU Super Admin tayari inaonekana kuwa imesakinishwa kwenye kifaa hiki. Tafuta alama ya MAMU Admin kwenye Home Screen au Apps.");
      return;
    }
    if (!installPrompt) {
      const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
      const manifestUrl = manifest?.href ?? "(manifest haijaunganishwa)";
      const hasServiceWorker = "serviceWorker" in navigator;
      const registration = hasServiceWorker ? await navigator.serviceWorker.getRegistration("/") : undefined;
      if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
        setInstallMessage("Kwenye iPhone/iPad: fungua Share, chagua Add to Home Screen, kisha Add.");
      } else if (!hasServiceWorker) {
        setInstallMessage("Kivinjari hiki hakitumii Service Worker. Fungua MAMU kwa Chrome au Edge iliyosasishwa.");
      } else if (!registration) {
        setInstallMessage("Chrome haijapata usajili wa Service Worker wa MAMU bado. Pakia upya ukurasa, subiri sekunde chache, kisha bonyeza Install tena. Manifest: " + manifestUrl);
      } else {
        setInstallMessage("Chrome haijatoa dirisha la usakinishaji kwa sasa. Fungua menyu ya Chrome (⋮) na uchague Install app au Save and share → Install page as. Ikiwa chaguo halipo, pakia upya ukurasa na hakikisha uko kwenye HTTPS. Service Worker: tayari imesajiliwa.");
      }
      return;
    }
    setInstalling(true);
    setInstallMessage("Chrome imepokea ombi la kusakinisha MAMU Super Admin. Subiri dirisha la uthibitisho...");
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstallMessage("Ombi limekubaliwa. Chrome inakamilisha usakinishaji wa MAMU Super Admin...");
      } else {
        setInstallMessage("Usakinishaji umeahirishwa. Unaweza kubonyeza Install tena au kutumia menyu ya Chrome → Install app.");
      }
      setInstallPrompt(null);
    } catch (error) {
      setInstallMessage("Chrome imeshindwa kuanzisha dirisha la Install: " + (error instanceof Error ? error.message : String(error)) + ". Pakia upya ukurasa na ujaribu tena kupitia menyu ya Chrome.");
      setInstallPrompt(null);
    } finally {
      setInstalling(false);
    }
  };

  useEffect(() => {
    if (!supabase) { setMessage("Supabase haijaunganishwa."); return; }
    let alive = true;
    // INITIAL_SESSION is the single source of truth on mount. Avoid racing a separate
    // getSession() call against the auth listener, which can cause duplicate loads.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      if (!alive) return;
      setSession(next);
      if (next?.user) {
        if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
          window.setTimeout(() => { if (alive) void loadDashboard(); }, 0);
        }
      } else {
        authGeneration.current += 1;
        dashboardRequest.current = null;
        setDashboard(null);
        setLoading(false);
        setMessage("Ingia kwa akaunti yako ya Super Admin.");
      }
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, [loadDashboard]);

  const signInWithPassword = async () => {
    if (!supabase || !email.trim() || !password || loading) return;
    setLoading(true);
    setMessage("Inathibitisha email na password...");
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) {
        setMessage(error.message === "Invalid login credentials"
          ? "Email au password si sahihi. Tumia password ya akaunti hii ya Supabase Auth."
          : `Imeshindikana kuingia: ${error.message}`);
        return;
      }
      if (!data.session || !data.user) {
        setMessage("Uthibitishaji haukurudisha session. Hakikisha mtandao upo, kisha pakia upya ukurasa na ujaribu tena.");
        return;
      }
      setPassword("");
      setMessage("Umeingia. Inakagua ruhusa ya Super Admin...");
      await loadDashboard();
    } catch (error) {
      setMessage(`Ombi la kuingia halikufika au halikukamilika: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    if (!supabase || loading) return;
    setLoading(true);
    setMessage("Inatoka kwenye akaunti salama...");
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setDashboard(null);
      setMessage("Umetoka kwenye akaunti ya Super Admin.");
    } catch (error) {
      setMessage(`Imeshindikana kutoka: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const loadImportQueue = async () => {
    if (!supabase || queueLoading) return;
    setQueueLoading(true);
    setImportMessage("Inapakia video zilizokusanywa kwa ukaguzi...");
    try {
      const { data, error } = await supabase.functions.invoke("import-african-nature-wallpaper", { body: { action: "list" } });
      if (error || data?.error) throw new Error(error?.message ?? data?.error);
      setQueuedWallpapers(data.items ?? []);
      setImportMessage(`Video ${data.total ?? 0} zinasubiri ukaguzi wako. Fungua kila video, iangalie, kisha kubali au kataa.`);
    } catch (error) {
      setImportMessage(`Imeshindikana kupakia foleni: ${error instanceof Error ? error.message : String(error)}`);
    } finally { setQueueLoading(false); }
  };

  const discoverWallpapers = async () => {
    if (!supabase || queueLoading || importing) return;
    setQueueLoading(true);
    setImportResults([]);
    setImportMessage("Inatafuta vyanzo vya video na kuthibitisha leseni kabla ya kuviweka kwenye foleni...");
    try {
      const { data, error } = await supabase.functions.invoke("import-african-nature-wallpaper", { body: { action: "discover" } });
      if (error || data?.error) throw new Error(error?.message ?? data?.error);
      setQueuedWallpapers(data.items ?? []);
      setImportResults(data.results ?? []);
      const accepted = (data.results ?? []).filter((x:ImportResult) => x.status === "queued_for_review").length;
      const rejected = (data.results ?? []).filter((x:ImportResult) => x.status === "failed").length;
      setImportMessage(`Utafutaji umekamilika: video ${accepted} zimeongezwa kwenye foleni; ${rejected} hazikupita ukaguzi wa leseni/ubora. Zilizopo: ${data.total ?? 0}.`);
    } catch (error) {
      setImportMessage(`Utafutaji umeshindwa: ${error instanceof Error ? error.message : String(error)}`);
    } finally { setQueueLoading(false); }
  };

  const decideWallpaper = async (slug:string, decision:"accept"|"reject") => {
    if (!supabase || reviewingSlug) return;
    const item=queuedWallpapers.find(x=>x.slug===slug);
    const verb=decision==="accept"?"kuikubali na kuihifadhi kwenye Supabase kama draft":"kuikataa na kuiondoa kwenye foleni";
    if (!window.confirm(`Una uhakika unataka ${verb}: ${item?.title ?? slug}?`)) return;
    setReviewingSlug(slug);
    setImportMessage(decision==="accept"?"Inapakua video na kuihifadhi kwenye Supabase Storage...":"Inaondoa video hii kwenye foleni ya ukaguzi...");
    try {
      const {data,error}=await supabase.functions.invoke("import-african-nature-wallpaper",{body:{action:decision,slug}});
      if(error || data?.error) throw new Error(error?.message ?? data?.error);
      setQueuedWallpapers(items=>items.filter(x=>x.slug!==slug));
      setImportMessage(decision==="accept"?"Umekubali wallpaper. Imehifadhiwa Supabase kama draft ambayo bado inahitaji ukaguzi wa mwisho kabla ya kuchapishwa.":"Umeikataa wallpaper; imeondolewa kwenye foleni na haitahifadhiwa kwenye maktaba ya MAMU.");
      await loadDashboard();
    } catch(error) {
      setImportMessage(`Kitendo hakikukamilika: ${error instanceof Error ? error.message : String(error)}. Kipengee kimeachwa kwenye foleni.`);
    } finally { setReviewingSlug(null); }
  };

  const review = async (paymentId: string, decision: "confirm" | "reject") => {
    if (!supabase || loading) return;
    const action = decision === "confirm" ? "thibitisha malipo haya" : "kataa malipo haya";
    if (!window.confirm(`Una uhakika unataka ${action}?`)) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("review-payment", { body: { payment_id: paymentId, decision } });
      if (error || data?.error) setMessage(`Kitendo hakikukamilika: ${error?.message ?? data?.error ?? "hitilafu"}`);
      else setMessage(decision === "confirm" ? "Malipo yamethibitishwa; subscription imeamilishwa." : "Malipo yamekataliwa.");
      await loadDashboard();
    } catch (error) {
      setMessage(`Ombi la malipo limeshindwa: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  if (!session?.user) return <main className="admin-shell super-admin-shell"><section className="admin-card super-admin-login"><a className="logo" href="/">✦ MAMU</a><h1>Super Admin</h1><a className="super-admin-install super-admin-apk-download" href="https://github.com/Eckson2621/Moving-wallpaper-/releases/download/mamu-latest/MAMU-Super-Admin.apk" download><Download size={16}/> Pakua Super Admin APK</a><button className="super-admin-install" type="button" onClick={() => void installSuperAdmin()} disabled={installing}><ShieldCheck size={16}/>{installing ? "Inaandaa Install..." : isInstalled ? "Angalia hali ya App" : "Install Web App"}</button>{installMessage ? <p className="super-admin-message" role="status">{installMessage}</p> : null}<label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" autoComplete="username" /></label><label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => { if (e.key === "Enter") void signInWithPassword(); }} placeholder="Password" autoComplete="current-password" /></label><button className="btn" disabled={loading || !email.trim() || !password} onClick={() => void signInWithPassword()}>{loading ? "Inaingia..." : "Ingia"}</button><p className="admin-message" role="status">{message}</p></section></main>;

  const summary = dashboard?.summary;
  return <main className="admin-shell super-admin-shell">
    <header className="super-admin-top"><a className="super-admin-install super-admin-apk-download" href="https://github.com/Eckson2621/Moving-wallpaper-/releases/download/mamu-latest/MAMU-Super-Admin.apk" download><Download size={16}/> Pakua APK</a><button className="super-admin-menu-toggle" aria-label={sidebarOpen ? "Funga menyu" : "Fungua menyu"} onClick={() => setSidebarOpen(v => !v)}>{sidebarOpen ? <X size={20}/> : <Menu size={20}/>}</button><a className="logo" href="/">✦ MAMU</a><div><span className="eyebrow">PRIVATE · SUPER ADMIN ONLY</span><h1>Control Center</h1><p>{session.user.email} · Mfumo mkuu wa usimamizi</p></div><button type="button" onClick={() => void signOut()} disabled={loading} aria-label="Toka kwenye akaunti ya Super Admin" title="Toka kwenye akaunti" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",gap:8,padding:"10px 14px",borderRadius:12,border:"1px solid rgba(255,255,255,.18)",background:"rgba(255,255,255,.08)",color:"inherit",fontWeight:700,cursor:loading?"wait":"pointer",whiteSpace:"nowrap"}}><LogOut size={17}/><span>{loading ? "Inashughulikia..." : "Toka"}</span></button></header>{installMessage ? <p className="super-admin-message" role="status">{installMessage}</p> : null}
    <div className="super-admin-layout">
      {sidebarOpen ? <button className="super-admin-sidebar-backdrop" aria-label="Funga menyu" onClick={() => setSidebarOpen(false)}/> : null}
      <aside className={`super-admin-sidebar ${sidebarOpen ? "is-open" : ""}`}>
        <div className="super-admin-sidebar-heading"><span>MAIN MENU</span><button aria-label="Funga menyu" onClick={() => setSidebarOpen(false)}><X size={17}/></button></div>
        <button className={tab === "overview" ? "selected" : ""} aria-current={tab === "overview" ? "page" : undefined} onClick={() => {setTab("overview");setMessage("Umerudi kwenye Dashboard kuu ya Super Admin.");setSidebarOpen(false);window.scrollTo({top:0,behavior:"smooth"})}}><Home size={18}/> <span>Dashboard ya Mwanzo</span></button>
        <button className={tab === "overview" ? "selected" : ""} onClick={() => {setTab("overview");setMessage("Muhtasari wa mfumo.");setSidebarOpen(false)}}><LayoutDashboard size={18}/> <span>Muhtasari</span></button>
        <button className={tab === "devices" ? "selected" : ""} onClick={() => {setTab("devices");setMessage("Orodha ya watumiaji na vifaa.");setSidebarOpen(false)}}><Users size={18}/> <span>Watumiaji na vifaa</span></button>
        <button className={tab === "subscriptions" ? "selected" : ""} onClick={() => {setTab("subscriptions");setMessage("Mipango na subscriptions za MAMU.");setSidebarOpen(false)}}><Crown size={18}/> <span>Subscriptions</span></button>
        <button className={tab === "payments" ? "selected" : ""} onClick={() => {setTab("payments");setMessage("Historia na uhakiki wa malipo.");setSidebarOpen(false)}}><CreditCard size={18}/> <span>Malipo</span></button>
        <button className={tab === "import" ? "selected" : ""} onClick={() => {setTab("import");setMessage("Kagua video ulizopata kabla ya kuziingiza Supabase.");setSidebarOpen(false);void loadImportQueue()}}><Image size={18}/> <span>Import Wallpapers</span></button>
        <button className={tab === "management" ? "selected" : ""} onClick={() => {setTab("management");setMessage("Usimamizi kamili wa watumiaji, subscriptions, trial na usalama.");setSidebarOpen(false)}}><ShieldCheck size={18}/> <span>Usimamizi Kamili</span></button>
        <div className="super-admin-sidebar-heading super-admin-sidebar-section"><span>MANAGEMENT</span></div>
        <a href="/admin#wallpapers"><Image size={18}/><span>Wallpapers Studio</span><ExternalLink size={13}/></a>
        <a href="/admin#admins"><ShieldCheck size={18}/><span>Admins na roles</span><ExternalLink size={13}/></a>
        <a href="/admin#payments"><CreditCard size={18}/><span>Mipangilio ya malipo</span><ExternalLink size={13}/></a>
        <a href="/admin#editorial"><Settings size={18}/><span>Maudhui na muktadha</span><ExternalLink size={13}/></a>
        <div className="super-admin-sidebar-heading super-admin-sidebar-section"><span>VITENDO VYA MFUMO</span></div><button onClick={() => {void loadDashboard();setSidebarOpen(false)}} disabled={loading}><RefreshCw size={17}/> <span>{loading ? "Inapakia..." : "Refresh data"}</span></button><button className="super-admin-sidebar-install" type="button" onClick={() => {void installSuperAdmin();setSidebarOpen(false)}} disabled={installing}><ShieldCheck size={17}/> <span>{installing ? "Inaandaa Install..." : isInstalled ? "Angalia hali ya App" : "Install Super Admin App"}</span></button><button onClick={() => {setSidebarOpen(false);void signOut()}} disabled={loading}><LogOut size={17}/> <span>{loading ? "Inatoka..." : "Toka kwenye akaunti"}</span></button><div className="super-admin-sidebar-bottom"><span>ROLE: SUPER ADMIN</span><small>Chagua sehemu yoyote. Kila kitufe kinafungua ukurasa au sehemu husika; ruhusa zinathibitishwa na server.</small></div>
      </aside>
      <div className="super-admin-content">
        <p className="super-admin-message" role="status">{message}</p>
        {summary ? <section className="admin-stats super-admin-stats">
          <article><small>VIFAA VILIVYOSAJILIWA</small><strong>{summary.registered_devices.toLocaleString()}</strong></article>
          <article><small>PRO ACTIVE</small><strong>{summary.active_subscriptions.toLocaleString()}</strong></article>
          <article><small>MALIPO YANAYOSUBIRI</small><strong>{summary.pending_payments.toLocaleString()}</strong></article>
          <article><small>MALIPO YALIYOTHIBITISHWA</small><strong>{summary.confirmed_payments.toLocaleString()}</strong></article>
        </section> : null}
        {tab === "overview" ? <><section className="admin-card"><h2>Hali ya mfumo</h2><div className="super-admin-overview-grid"><div><b>Usimamizi wa akaunti</b><span>Roles na wasimamizi wengine</span><a href="/admin">Fungua Admin Studio</a></div><div><b>Maktaba ya wallpapers</b><span>Video, posters, variants na editorial</span><a href="/admin">Simamia maudhui</a></div><div><b>Malipo na mipango</b><span>Uhakiki wa malipo na mipangilio ya mpokeaji</span><a href="/admin">Mipangilio ya malipo</a></div></div></section>
        <section className="admin-card"><h2>Matukio ya hivi karibuni</h2><h3>Vifaa vilivyoonekana karibuni</h3>{dashboard?.devices.slice(0, 6).map((device, index) => <div className="admin-row" key={`${device.user_id}-${index}`}><div><b>{device.email ?? device.user_id}</b><small>{device.platform ?? "platform haijulikani"} · {device.app_version ?? "version —"} · Mwisho: {date(device.last_seen_at)}</small></div></div>)}{!dashboard?.devices.length ? <p>Bado hakuna kifaa kilichosajiliwa.</p> : null}</section></> : null}
        {tab === "devices" ? <section className="admin-card"><h2>Vifaa vilivyosajiliwa ({dashboard?.devices.length ?? 0})</h2><p>Orodha hii inategemea vifaa vilivyoripoti usajili kwa MAMU; si takwimu ya downloads za Play Store.</p>{dashboard?.devices.map((device, index) => <div className="admin-row" key={`${device.user_id}-${index}`}><div><b>{device.email ?? device.user_id}</b><small>{device.platform ?? "—"} · {device.app_version ?? "—"} · Trial: {date(device.trial_ends_at)} · Last seen: {date(device.last_seen_at)}</small></div></div>)}</section> : null}
        {tab === "subscriptions" ? <section className="admin-card"><h2>Subscriptions ({dashboard?.subscriptions.length ?? 0})</h2>{dashboard?.subscriptions.map(sub => <div className="admin-row" key={sub.id}><div><b>{sub.email ?? sub.user_id}</b><small>{sub.plan_code} · {money(sub.amount_tzs)} · {sub.status} · {date(sub.starts_at)} hadi {date(sub.ends_at)}</small></div></div>)}</section> : null}
        {tab === "payments" ? <section className="admin-card"><h2>Historia ya malipo ({dashboard?.payments.length ?? 0})</h2>{dashboard?.payments.map(payment => <div className="admin-row super-admin-payment" key={payment.id}><div><b>{money(payment.amount_tzs)} · {payment.status}</b><small>{payment.email ?? payment.user_id} · {payment.payer_phone ?? "Simu —"} · Ref: {payment.provider_reference ?? "—"} · {date(payment.submitted_at)}</small>{payment.review_note ? <small>Maelezo: {payment.review_note}</small> : null}</div>{payment.status === "pending" ? <div className="admin-actions"><button disabled={loading} onClick={() => void review(payment.id, "confirm")}>Thibitisha</button><button disabled={loading} onClick={() => void review(payment.id, "reject")}>Kataa</button></div> : null}</div>)}</section> : null}
        {tab === "management" ? <SuperAdminManagement /> : null}
        {tab === "import" ? <section className="admin-card super-admin-import">
          <span className="eyebrow">MAMU CONTENT INGESTION</span>
          <h2>Import moving wallpapers</h2>
          <p>Kusanya video kutoka vyanzo vya nje vyenye leseni. Zitaonekana hapa kwa preview ili uzitazame na uhakiki muda, ubora, eneo, mtayarishaji na leseni kabla ya kuamua.</p>
          <p><b>Muhimu:</b> Ukibonyeza <b>Kubali na Hifadhi</b>, video itaingia Supabase kama draft. Ukibonyeza <b>Kataa na Futa</b>, itafutwa kwenye foleni na haitapakiwa Supabase. Hakuna wallpaper itakayochapishwa moja kwa moja.</p>
          <div className="admin-stats super-admin-import-stats">
            <article><small>VIDEO ZINAZOSUBIRI</small><strong>{queuedWallpapers.length}</strong></article>
            <article><small>MATOKEO YA UTAFUTAJI</small><strong>{importResults.length}</strong></article>
          </div>
          <div className="super-admin-import-actions">
            <button className="btn" disabled={queueLoading || importing || loading} onClick={() => void discoverWallpapers()}>{queueLoading ? "Inatafuta..." : "Tafuta video mpya"}</button>
            <button className="btn btn-secondary" disabled={queueLoading || loading} onClick={() => void loadImportQueue()}>Refresh foleni</button>
          </div>
          <p className="admin-message" role="status" aria-live="polite">{importMessage}</p>
          {queuedWallpapers.length ? <div className="super-admin-review-queue"><h3>Video za kukagua ({queuedWallpapers.length})</h3>
            {queuedWallpapers.map(item => <article className="super-admin-review-card" key={item.id}>
              <div className="super-admin-review-video"><video controls playsInline preload="metadata" src={item.preview_url} aria-label={item.title}>Kivinjari hiki hakiwezi kucheza video hii.</video></div>
              <div className="super-admin-review-details">
                <h3>{item.title}</h3><p>{item.description}</p>
                <div className="super-admin-review-meta"><span>{item.location}</span><span>{item.duration_seconds ? `${Number(item.duration_seconds).toFixed(1)} sekunde` : "Muda haujulikani"}</span><span>{item.width} × {item.height}</span><span>{item.mime}</span></div>
                <p><b>Mtayarishaji:</b> {item.creator}<br/><b>Leseni:</b> {item.license_name}<br/><b>Credit:</b> {item.credit}</p>
                <a href={item.source_url} target="_blank" rel="noreferrer">Fungua chanzo na masharti ya leseni</a>
                <div className="super-admin-review-actions">
                  <button disabled={reviewingSlug!==null} onClick={() => void decideWallpaper(item.slug,"accept")}>{reviewingSlug===item.slug ? "Inashughulikia..." : "✓ Kubali na Hifadhi"}</button>
                  <button disabled={reviewingSlug!==null} onClick={() => void decideWallpaper(item.slug,"reject")}>✕ Kataa na Futa</button>
                </div>
              </div>
            </article>)}
          </div> : <p>Foleni haina video kwa sasa. Bonyeza “Tafuta video mpya” kukusanya video zenye leseni zilizokaguliwa.</p>}
          {importResults.length ? <div className="admin-list"><h3>Ripoti ya utafutaji</h3>{importResults.map((item,index)=><div className="admin-row" key={item.slug+index}><div><b>{item.title ?? item.slug}</b><small>{item.slug} · {item.creator ?? ""} · {item.licence ?? ""}</small>{item.error ? <small className="super-admin-import-error">{item.error}</small> : null}</div><span>{item.status}</span></div>)}</div> : null}
        </section> : null}
        <footer className="super-admin-footer"><span>MAMU Control Center · Ulinzi wa server unathibitisha role ya Super Admin kwa kila ombi.</span><a href="/">Fungua MAMU</a></footer>
      </div>
    </div>
  </main>;
}
